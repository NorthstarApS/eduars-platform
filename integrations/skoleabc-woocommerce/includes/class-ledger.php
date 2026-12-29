<?php
namespace SkoleABC\Eduars;

defined( 'ABSPATH' ) || exit;

/**
 * What Eduars has been told, or is about to be told, about one order. Kept in protected order meta
 * and saved before anything is sent, so an event always has the same id, also after a crash.
 *
 * codes:  product code => { items, state (open|closed), generation, box (encrypted claim code) }
 * events: { id, type, code, generation, at, status (waiting|sent|failed), attempts, next }
 */
final class Ledger {
	const META = '_skoleabc_eduars';

	public static function load( \WC_Order $order ): array {
		$data = $order->get_meta( self::META, true );
		if ( ! is_array( $data ) || ! isset( $data['codes'], $data['events'], $data['last'] ) ) {
			return array(
				'codes'  => array(),
				'events' => array(),
				'last'   => 0,
			);
		}
		return $data;
	}

	/** Saves only the meta, so no order hooks run. */
	public static function save( \WC_Order $order, array $ledger ): void {
		$order->update_meta_data( self::META, $ledger );
		$order->save_meta_data();
	}

	/**
	 * Compares the order with what has been told and adds the missing events. A product that opens again
	 * after a refund gets a new generation and therefore a new id and a new code.
	 */
	public static function reconcile( array $ledger, \WC_Order $order, int $now_ms ): array {
		$lines = Order_State::lines_by_code( $order );
		$codes = array_unique( array_merge( array_map( 'strval', array_keys( $lines ) ), array_map( 'strval', array_keys( $ledger['codes'] ) ) ) );
		foreach ( $codes as $code ) {
			$known  = $ledger['codes'][ $code ] ?? null;
			// Lines already told about still count if the product list is changed later.
			$items  = array_values( array_unique( array_merge( $known['items'] ?? array(), $lines[ $code ] ?? array() ) ) );
			$wanted = Order_State::wanted( $order, $items );
			$open   = 'open' === ( $known['state'] ?? '' );
			if ( null === $wanted || ( Order_State::OPEN === $wanted ) === $open ) {
				if ( $open ) {
					$ledger['codes'][ $code ]['items'] = $items;
				}
				continue;
			}
			$generation = ( $known['generation'] ?? 0 ) + ( $open ? 0 : 1 );
			if ( Order_State::OPEN !== $wanted ) {
				$type = Order_State::CANCELLED === $wanted ? 'cancelled' : 'refunded';
			} else {
				$type = 'completed';
			}
			$ledger['last']           = max( $now_ms, $ledger['last'] + 1 );
			$ledger['codes'][ $code ] = array(
				'items'      => $items,
				'state'      => $open ? 'closed' : 'open',
				'generation' => $generation,
				'box'        => '',
			);
			$ledger['events'][]       = array(
				'id'         => 'wc:' . $order->get_id() . ':' . $code . ':' . $type . ':' . $generation,
				'type'       => 'purchase.' . $type,
				'code'       => $code,
				'generation' => $generation,
				'at'         => self::iso( $ledger['last'] ),
				'status'     => 'waiting',
				'attempts'   => 0,
				'next'       => 0,
			);
		}
		return $ledger;
	}

	/** Used by "synkronisér igen": tries failed events again and asks for a missing code again. */
	public static function retry( array $ledger, string $order_id ): array {
		foreach ( $ledger['events'] as $i => $event ) {
			$code    = $ledger['codes'][ $event['code'] ];
			$current = 'purchase.completed' === $event['type'] && 'open' === $code['state'] && $code['generation'] === $event['generation'];
			$missing = $current && '' === Code_Box::open( $code['box'], $order_id, (string) $event['code'] );
			if ( 'sent' !== $event['status'] || $missing ) {
				$ledger['events'][ $i ]['status']   = 'waiting';
				$ledger['events'][ $i ]['attempts'] = 0;
				$ledger['events'][ $i ]['next']     = 0;
			}
		}
		return $ledger;
	}

	/** Index of the first waiting event. Later events wait for it, so Eduars gets them in order. */
	public static function next( array $ledger ): ?int {
		foreach ( $ledger['events'] as $i => $event ) {
			if ( 'waiting' === $event['status'] ) {
				return $i;
			}
		}
		return null;
	}

	private static function iso( int $ms ): string {
		return gmdate( 'Y-m-d\TH:i:s', intdiv( $ms, 1000 ) ) . sprintf( '.%03dZ', $ms % 1000 );
	}
}
