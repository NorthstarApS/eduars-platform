<?php
namespace SkoleABC\Eduars;

defined( 'ABSPATH' ) || exit;

/** Reads from the order whether a product should give access right now. Changes nothing. */
final class Order_State {
	const OPEN      = 'open';
	const REFUNDED  = 'refunded';
	const CANCELLED = 'cancelled';

	/**
	 * Order lines grouped by Eduars product code. A code on the variation goes before one on the product.
	 *
	 * @return array<string, int[]>
	 */
	public static function lines_by_code( \WC_Order $order ): array {
		$products = Config::products();
		$lines    = array();
		foreach ( $order->get_items() as $item_id => $item ) {
			$code = $products[ (int) $item->get_variation_id() ] ?? $products[ (int) $item->get_product_id() ] ?? null;
			if ( null !== $code ) {
				$lines[ $code ][] = (int) $item_id;
			}
		}
		return $lines;
	}

	/**
	 * @param int[] $item_ids Order lines for one product code.
	 * @return string|null Null means: do not change anything.
	 */
	public static function wanted( \WC_Order $order, array $item_ids ): ?string {
		if ( $order->has_status( 'refunded' ) ) {
			return self::REFUNDED;
		}
		if ( $order->has_status( 'cancelled' ) ) {
			return self::CANCELLED;
		}
		$found = 0;
		$kept  = 0;
		foreach ( $order->get_items() as $item_id => $item ) {
			if ( in_array( (int) $item_id, $item_ids, true ) ) {
				++$found;
				$kept += self::line_refunded( $order, (int) $item_id, $item ) ? 0 : 1;
			}
		}
		if ( 0 === $found ) {
			return null;
		}
		if ( 0 === $kept ) {
			return self::REFUNDED;
		}
		return self::is_paid( $order ) ? self::OPEN : null;
	}

	/** Cash on delivery counts as paid when the order is completed, not when it is accepted. */
	public static function is_paid( \WC_Order $order ): bool {
		if ( ! $order->is_paid() || ! $order->get_date_paid() ) {
			return false;
		}
		return 'cod' !== $order->get_payment_method() || $order->has_status( 'completed' );
	}

	/**
	 * A line is refunded when every unit or the whole amount is. A refund entered only as an amount on
	 * the order, without choosing a line, does not say which product it is for and closes nothing.
	 */
	private static function line_refunded( \WC_Order $order, int $item_id, $item ): bool {
		$total = (float) $item->get_total();
		$units = abs( (float) $order->get_qty_refunded_for_item( $item_id ) );
		$all   = $units > 0 && $units >= (float) $item->get_quantity();
		if ( $total <= 0 ) {
			return $all;
		}
		$refunded = abs( (float) $order->get_total_refunded_for_item( $item_id ) );
		return ( $all && $refunded > 0 ) || $refunded >= $total - 0.005;
	}
}
