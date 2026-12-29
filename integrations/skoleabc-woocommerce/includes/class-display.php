<?php
namespace SkoleABC\Eduars;

defined( 'ABSPATH' ) || exit;

/** Shows the claim code to the buyer on the order page and the receipt page. */
final class Display {
	public static function register(): void {
		add_action( 'woocommerce_order_details_after_order_table', array( self::class, 'show' ) );
	}

	public static function show( $order ): void {
		if ( ! $order instanceof \WC_Order || ! self::is_buyer( $order ) || ! Order_State::is_paid( $order ) ) {
			return;
		}
		$order_id = (string) $order->get_id();
		$ledger   = Ledger::load( $order );
		$rows     = array();
		foreach ( Order_State::lines_by_code( $order ) as $code => $items ) {
			$code  = (string) $code;
			$known = $ledger['codes'][ $code ] ?? null;
			$items = array_merge( $items, $known['items'] ?? array() );
			// Asks the order itself, so the code disappears at once after a refund.
			if ( Order_State::OPEN !== Order_State::wanted( $order, $items ) ) {
				continue;
			}
			$open   = 'open' === ( $known['state'] ?? '' );
			$rows[] = $open ? Code_Box::open( $known['box'], $order_id, $code ) : '';
		}
		if ( ! $rows ) {
			return;
		}
		echo '<section class="skoleabc-eduars"><h2>' . esc_html__( 'Din adgang til Eduars', 'skoleabc-eduars' ) . '</h2>';
		foreach ( $rows as $token ) {
			if ( '' === $token ) {
				echo '<p>' . esc_html__( 'Din kode er på vej. Genindlæs siden om lidt. Kontakt os, hvis den ikke er kommet i morgen.', 'skoleabc-eduars' ) . '</p>';
			} else {
				echo '<p>' . esc_html__( 'Din indløsningskode:', 'skoleabc-eduars' ) . ' <code style="overflow-wrap:anywhere">' . esc_html( $token ) . '</code></p>';
				echo '<p><a class="button" rel="noreferrer" href="' . esc_url( Config::redeem_url( $token ) ) . '">' . esc_html__( 'Indløs koden på Eduars', 'skoleabc-eduars' ) . '</a></p>';
			}
		}
		echo '<p>' . esc_html__( 'Log ind på Eduars, eller opret en gratis konto, og indløs koden her:', 'skoleabc-eduars' ) . ' ' . esc_html( Config::redeem_url() ) . '</p>';
		echo '<p>' . esc_html__( 'Koden kan bruges af én lærer. Del den ikke med andre.', 'skoleabc-eduars' ) . '</p></section>';
	}

	/**
	 * The customer's own login, or the secret order key from the receipt link. WooCommerce's "view_order"
	 * right is not used here, because it also matches visitors without login on guest orders.
	 */
	private static function is_buyer( \WC_Order $order ): bool {
		$user = get_current_user_id();
		if ( $user > 0 && $user === (int) $order->get_customer_id() ) {
			return true;
		}
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- the order key is the proof.
		$key = isset( $_GET['key'] ) && is_string( $_GET['key'] ) ? sanitize_text_field( wp_unslash( $_GET['key'] ) ) : '';
		return '' !== $key && hash_equals( (string) $order->get_order_key(), $key );
	}
}
