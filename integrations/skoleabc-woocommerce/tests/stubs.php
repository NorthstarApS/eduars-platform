<?php
/** Small stand-ins for WordPress, WooCommerce and Eduars. Enough for run.php, not a replacement for a real test shop. */

define( 'ABSPATH', __DIR__ );
define( 'DB_NAME', 'synthetic' );

final class T {
	public static $orders = array();
	public static $jobs   = array();
	public static $hooks  = array();
	public static $logs   = array();
	public static $notes  = array();
	public static $sent   = array();
	public static $user   = 0;
	public static $locked = false;
	/** up, down, lost (Eduars handles the event, but the answer is lost) or denied. */
	public static $eduars = 'up';
	public static $seen   = array();
	public static $closed = array();
	public static $env    = 'production';
}

class WC_Order_Item_Stub {
	public $product;
	public $variation;
	public $qty;
	public $total;
	public function __construct( $product, $qty, $total, $variation = 0 ) {
		$this->product   = $product;
		$this->qty       = $qty;
		$this->total     = $total;
		$this->variation = $variation;
	}
	public function get_product_id() { return $this->product; }
	public function get_variation_id() { return $this->variation; }
	public function get_quantity() { return $this->qty; }
	public function get_total() { return (string) $this->total; }
}

class WC_Order {
	public $id;
	public $status   = 'pending';
	public $method   = 'card';
	public $paid     = false;
	public $customer = 7;
	public $items    = array();
	public $refunds  = array();
	public $meta     = array();
	public $stored   = array();
	public function __construct( $id, $items ) {
		$this->id        = $id;
		$this->items     = $items;
		T::$orders[ $id ] = $this;
	}
	public function get_id() { return $this->id; }
	public function get_items() { return $this->items; }
	public function has_status( $status ) { return $this->status === $status; }
	public function is_paid() { return in_array( $this->status, array( 'processing', 'completed' ), true ); }
	public function get_date_paid() { return $this->paid ? new DateTime() : null; }
	public function get_payment_method() { return $this->method; }
	public function get_customer_id() { return $this->customer; }
	public function get_order_key() { return 'wc_order_key' . $this->id; }
	public function get_qty_refunded_for_item( $id ) { return -1 * ( $this->refunds[ $id ][0] ?? 0 ); }
	public function get_total_refunded_for_item( $id ) { return $this->refunds[ $id ][1] ?? 0; }
	public function get_meta( $key ) { return $this->meta[ $key ] ?? ''; }
	public function update_meta_data( $key, $value ) { $this->meta[ $key ] = $value; }
	public function save_meta_data() { $this->stored = $this->meta; }
	public function read_meta_data( $force ) { $this->meta = $this->stored; }
	public function add_order_note( $text, $customer = 0 ) { T::$notes[] = array( $text, $customer ); }
}

class WooCommerce {}
class WP_Error {
	public function get_error_code() { return 'http_request_failed'; }
}

$wpdb = new class() {
	public $prefix = 'wp_';
	public function prepare( $sql, $value ) { return $sql . $value; }
	public function get_var( $sql ) {
		if ( false !== strpos( $sql, 'RELEASE' ) ) {
			return '1';
		}
		return T::$locked ? '0' : '1';
	}
};

function add_action( $hook, $callback, $priority = 10, $args = 1 ) { T::$hooks[ $hook ][] = array( $callback, $args ); }
function add_filter( $hook, $callback, $priority = 10, $args = 1 ) { add_action( $hook, $callback, $priority, $args ); }
function do_action( $hook, ...$values ) {
	foreach ( T::$hooks[ $hook ] ?? array() as $entry ) {
		call_user_func_array( $entry[0], array_slice( $values, 0, $entry[1] ) );
	}
}
function register_deactivation_hook( $file, $callback ) {}
function wp_get_environment_type() { return T::$env; }
function wp_parse_url( $url ) { return parse_url( $url ); }
function wp_json_encode( $value, $options = 0 ) { return json_encode( $value, $options ); }
function wc_get_order( $id ) { return T::$orders[ $id ] ?? false; }
function wc_get_logger() {
	return new class() {
		public function warning( $text, $context ) { T::$logs[] = $text; }
	};
}
function as_enqueue_async_action( $hook, $args, $group ) { T::$jobs[] = array( 0, $hook, $args ); }
function as_schedule_single_action( $time, $hook, $args, $group ) { T::$jobs[] = array( $time, $hook, $args ); }
function as_unschedule_all_actions( $hook ) { T::$jobs = array(); }
function get_current_user_id() { return T::$user; }
function __( $text, $domain ) { return $text; }
function esc_html( $text ) { return htmlspecialchars( $text, ENT_QUOTES ); }
function esc_html__( $text, $domain ) { return esc_html( $text ); }
function esc_url( $url ) { return esc_html( $url ); }
function sanitize_text_field( $text ) { return trim( strip_tags( $text ) ); }
function wp_unslash( $text ) { return stripslashes( $text ); }
function is_wp_error( $value ) { return $value instanceof WP_Error; }
function wp_remote_retrieve_response_code( $response ) { return $response['code']; }
function wp_remote_retrieve_body( $response ) { return $response['body']; }

/** Behaves as docs/SKOLEABC_WEBHOOK_CONTRACT.md describes. */
function wp_remote_post( $url, $args ) {
	T::$sent[] = array( $url, $args );
	if ( 'down' === T::$eduars ) {
		return new WP_Error();
	}
	$time     = $args['headers']['X-Eduars-Timestamp'];
	$expected = hash_hmac( 'sha256', $time . '.' . $args['body'], (string) getenv( 'SKOLEABC_EDUARS_SECRET' ) );
	if ( 'denied' === T::$eduars || $expected !== $args['headers']['X-Eduars-Signature'] ) {
		return array( 'code' => 401, 'body' => '{"ok":false,"error":"invalid-signature"}' );
	}
	$event     = json_decode( $args['body'], true );
	$key       = $event['orderId'] . '|' . $event['productCode'];
	$duplicate = isset( T::$seen[ $event['id'] ] );
	$answer    = array( 'ok' => true, 'duplicate' => $duplicate );
	T::$seen[ $event['id'] ] = true;
	if ( 'purchase.completed' !== $event['type'] ) {
		T::$closed[ $key ] = $event['occurredAt'];
	} elseif ( ( T::$closed[ $key ] ?? '' ) >= $event['occurredAt'] ) {
		$answer['revoked'] = true;
	} else {
		$answer['claimToken'] = 'claim_' . hash( 'sha256', $event['id'] );
	}
	return 'lost' === T::$eduars ? new WP_Error() : array( 'code' => 200, 'body' => json_encode( $answer ) );
}
