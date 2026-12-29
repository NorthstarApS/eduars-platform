<?php
namespace SkoleABC\Eduars;

defined( 'ABSPATH' ) || exit;

/**
 * Order hooks only put a job in WooCommerce's background queue (Action Scheduler). All contact with
 * Eduars happens in the job, so checkout never waits for Eduars and never fails because of it.
 */
final class Sync {
	const HOOK   = 'skoleabc_eduars_sync';
	const GROUP  = 'skoleabc-eduars';
	const ACTION = 'skoleabc_eduars_resync';

	/** Seconds until the next attempt. The number of entries is also the number of attempts. */
	const DELAYS = array( 60, 300, 900, 3600, 10800, 43200, 86400, 86400 );

	public static function register(): void {
		foreach ( array( 'woocommerce_payment_complete', 'woocommerce_order_status_changed', 'woocommerce_order_refunded' ) as $hook ) {
			add_action( $hook, array( self::class, 'order_changed' ) );
		}
		// Here the order id is the second argument.
		add_action(
			'woocommerce_refund_deleted',
			static function ( $refund_id, $order_id ) {
				self::order_changed( $order_id );
			},
			10,
			2
		);
		add_action( self::HOOK, array( self::class, 'run' ), 10, 2 );
		add_filter( 'woocommerce_order_actions', array( self::class, 'add_order_action' ), 10, 2 );
		add_action( 'woocommerce_order_action_' . self::ACTION, array( self::class, 'resync' ) );
	}

	/** Runs during checkout and in the admin. Must never throw and never contact Eduars. */
	public static function order_changed( $order_id ): void {
		try {
			$order = wc_get_order( $order_id );
			if ( $order instanceof \WC_Order && self::relevant( $order ) ) {
				self::schedule( $order->get_id(), 0 );
			}
		} catch ( \Throwable $error ) {
			self::log( 'job not queued: order=' . (int) $order_id . ' error=' . get_class( $error ) );
		}
	}

	/** Background job. */
	public static function run( $order_id, $retry = false ): void {
		$order_id = (int) $order_id;
		if ( $order_id <= 0 || ! Config::ready() ) {
			return;
		}
		if ( ! self::lock( $order_id ) ) {
			self::schedule( $order_id, 60, (bool) $retry );
			return;
		}
		try {
			self::process( $order_id, (bool) $retry );
		} finally {
			self::unlock( $order_id );
		}
	}

	private static function process( int $order_id, bool $retry ): void {
		$order = wc_get_order( $order_id );
		if ( ! $order instanceof \WC_Order ) {
			return;
		}
		$order->read_meta_data( true );
		$before = Ledger::load( $order );
		$ledger = $retry ? Ledger::retry( $before, (string) $order_id ) : $before;
		$ledger = Ledger::reconcile( $ledger, $order, (int) floor( microtime( true ) * 1000 ) );
		if ( $ledger !== $before ) {
			Ledger::save( $order, $ledger );
		}

		while ( null !== ( $i = Ledger::next( $ledger ) ) ) {
			$event = $ledger['events'][ $i ];
			if ( $event['attempts'] >= count( self::DELAYS ) ) {
				$ledger = self::give_up( $order, $ledger, $i );
				continue;
			}
			if ( $event['next'] > time() ) {
				return; // A job for that time is already queued.
			}

			// Count the attempt and queue the next one first. If PHP stops during the call, it continues later.
			$delay                              = self::DELAYS[ $event['attempts'] ];
			$ledger['events'][ $i ]['attempts'] = $event['attempts'] + 1;
			$ledger['events'][ $i ]['next']     = time() + $delay;
			Ledger::save( $order, $ledger );
			self::schedule( $order_id, $delay );

			$answer = Client::send( $event, (string) $order_id );
			if ( ! $answer['ok'] ) {
				self::log( 'not delivered: event=' . $event['id'] . ' attempt=' . ( $event['attempts'] + 1 ) . ' reason=' . $answer['reason'] );
				if ( $event['attempts'] + 1 < count( self::DELAYS ) ) {
					return;
				}
				$ledger = self::give_up( $order, $ledger, $i );
				continue;
			}
			$ledger['events'][ $i ]['status'] = 'sent';
			$ledger                           = self::store_code( $order, $ledger, $event, $answer );
			Ledger::save( $order, $ledger );
		}
	}

	private static function store_code( \WC_Order $order, array $ledger, array $event, array $answer ): array {
		$code = $ledger['codes'][ $event['code'] ];
		if ( 'purchase.completed' !== $event['type'] || 'open' !== $code['state'] || $code['generation'] !== $event['generation'] ) {
			return $ledger; // Refunded in the meantime. The code is not kept.
		}
		if ( '' !== $answer['token'] ) {
			$ledger['codes'][ $event['code'] ]['box'] = Code_Box::lock( $answer['token'], (string) $order->get_id(), (string) $event['code'] );
			return $ledger;
		}
		self::note( $order, __( 'Eduars har registreret købet, men gav ingen indløsningskode. Kontakt Eduars-support med ordrenummeret.', 'skoleabc-eduars' ) );
		return $ledger;
	}

	private static function give_up( \WC_Order $order, array $ledger, int $i ): array {
		$ledger['events'][ $i ]['status'] = 'failed';
		Ledger::save( $order, $ledger );
		self::log( 'given up: event=' . $ledger['events'][ $i ]['id'] );
		self::note( $order, __( 'Eduars kunne ikke få besked om en ændring på ordren. Vælg ordrehandlingen "Synkronisér med Eduars igen", når forbindelsen virker.', 'skoleabc-eduars' ) );
		return $ledger;
	}

	public static function add_order_action( $actions, $order = null ) {
		if ( is_array( $actions ) && $order instanceof \WC_Order && self::relevant( $order ) ) {
			$actions[ self::ACTION ] = __( 'Synkronisér med Eduars igen', 'skoleabc-eduars' );
		}
		return $actions;
	}

	public static function resync( $order ): void {
		if ( $order instanceof \WC_Order ) {
			self::schedule( $order->get_id(), 0, true );
		}
	}

	/** On deactivation and uninstall. Order data is left alone. */
	public static function unschedule(): void {
		if ( function_exists( 'as_unschedule_all_actions' ) ) {
			as_unschedule_all_actions( self::HOOK );
		}
	}

	private static function relevant( \WC_Order $order ): bool {
		return array() !== Order_State::lines_by_code( $order ) || is_array( $order->get_meta( Ledger::META, true ) );
	}

	/** Extra jobs are harmless: a job only sends what is missing and due. */
	private static function schedule( int $order_id, int $delay, bool $retry = false ): void {
		if ( $delay > 0 ) {
			as_schedule_single_action( time() + $delay, self::HOOK, array( $order_id, $retry ), self::GROUP );
		} else {
			as_enqueue_async_action( self::HOOK, array( $order_id, $retry ), self::GROUP );
		}
	}

	/** Two jobs for the same order must not run at once. The database frees the lock if PHP stops. */
	private static function lock( int $order_id ): bool {
		global $wpdb;
		return '1' === (string) $wpdb->get_var( $wpdb->prepare( 'SELECT GET_LOCK(%s, 0)', self::lock_name( $order_id ) ) );
	}

	private static function unlock( int $order_id ): void {
		global $wpdb;
		$wpdb->get_var( $wpdb->prepare( 'SELECT RELEASE_LOCK(%s)', self::lock_name( $order_id ) ) );
	}

	private static function lock_name( int $order_id ): string {
		global $wpdb;
		return 'skoleabc_' . md5( DB_NAME . $wpdb->prefix . $order_id );
	}

	/** Private note, not shown or mailed to the customer. Must never contain the code. */
	private static function note( \WC_Order $order, string $text ): void {
		$order->add_order_note( $text, 0 );
	}

	/** Only ids and status codes. Never codes, secrets, addresses or answers from Eduars. */
	private static function log( string $text ): void {
		wc_get_logger()->warning( $text, array( 'source' => self::GROUP ) );
	}
}
