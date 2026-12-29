<?php
/**
 * Run with: php tests/run.php
 * Uses synthetic orders and stand-ins only. Contacts nothing.
 */

require __DIR__ . '/stubs.php';

use SkoleABC\Eduars\{Client, Config, Display, Ledger, Order_State, Sync};

const PRODUCT = 501;
const OTHER   = 502;
putenv( 'SKOLEABC_EDUARS_SECRET=synthetic-test-secret-with-32-characters' );
putenv( 'SKOLEABC_EDUARS_URL=https://eduars.example.test' );
putenv( 'SKOLEABC_EDUARS_PRODUCTS={"501":"test-pakke","502":"test-pakke-2"}' );

require dirname( __DIR__ ) . '/skoleabc-eduars.php';

$checks = 0;
$failed = 0;
function check( $name, $actual, $expected = true ) {
	global $checks, $failed;
	++$checks;
	if ( $actual !== $expected ) {
		++$failed;
		echo "FEJL  $name\n  fik:       " . json_encode( $actual ) . "\n  forventet: " . json_encode( $expected ) . "\n";
	}
}
function order( $id, $items = null ) {
	T::$eduars = 'up';
	T::$jobs   = array();
	return new WC_Order( $id, $items ?? array( 11 => new WC_Order_Item_Stub( PRODUCT, 1, 100 ) ) );
}
function status( $order, $to ) {
	$from          = $order->status;
	$order->status = $to;
	$order->paid   = $order->paid || in_array( $to, array( 'processing', 'completed' ), true );
	do_action( 'woocommerce_order_status_changed', $order->id, $from, $to, $order );
}
/** Runs the jobs that are waiting now. Jobs they add wait for the next call. */
function work() {
	$jobs    = T::$jobs;
	T::$jobs = array();
	foreach ( $jobs as $job ) {
		do_action( $job[1], ...$job[2] );
	}
}
/** As if the waiting time has passed. */
function skip_wait( $order ) {
	foreach ( $order->stored[ Ledger::META ]['events'] as $i => $event ) {
		$order->stored[ Ledger::META ]['events'][ $i ]['next'] = 0;
	}
	$order->meta = $order->stored;
}
/** The waiting time is over, and the next job runs. */
function work_later( $order ) {
	skip_wait( $order );
	T::$jobs = array( array( 0, Sync::HOOK, array( $order->id, false ) ) );
	work();
}
function events( $order ) {
	$list = array();
	foreach ( $order->stored[ Ledger::META ]['events'] ?? array() as $event ) {
		$list[] = $event['id'] . '=' . $event['status'];
	}
	return $list;
}
function page( $order, $user = 7, $key = null ) {
	T::$user = $user;
	$_GET    = null === $key ? array() : array( 'key' => $key );
	ob_start();
	Display::show( $order );
	return ob_get_clean();
}
function code_for( $id ) {
	return 'claim_' . hash( 'sha256', $id );
}

// Off by default, and strict about configuration.
check( 'off by default', Config::ready(), false );
do_action( 'plugins_loaded' );
check( 'no hooks while off', isset( T::$hooks['woocommerce_payment_complete'] ), false );
putenv( 'SKOLEABC_EDUARS_ENABLED=true' );
check( 'ready when complete', Config::ready() );
foreach ( array( 'http://eduars.example.test', 'http://127.0.0.1:4688', 'https://u:p@eduars.example.test', 'https://eduars.example.test/x', 'eduars' ) as $url ) {
	putenv( "SKOLEABC_EDUARS_URL=$url" );
	check( "address refused: $url", Config::endpoint(), '' );
}
T::$env = 'local';
putenv( 'SKOLEABC_EDUARS_URL=http://127.0.0.1:4688' );
check( 'http on this machine in a local environment', Config::endpoint(), 'http://127.0.0.1:4688/api/skoleabc/webhook' );
T::$env = 'production';
putenv( 'SKOLEABC_EDUARS_URL=https://eduars.example.test' );
putenv( 'SKOLEABC_EDUARS_PRODUCTS' );
check( 'no products by default', Config::products(), array() );
putenv( 'SKOLEABC_EDUARS_PRODUCTS={"501":"test-pakke","502":"test-pakke-2"}' );
do_action( 'plugins_loaded' );

// Signature: the same example is used by the Eduars tests.
$vector = json_decode( file_get_contents( __DIR__ . '/vector.json' ), true );
$sample = array(
	'id'   => 'wc:1001:test-pakke:completed:1',
	'type' => 'purchase.completed',
	'code' => 'test-pakke',
	'at'   => '2026-01-01T12:00:00.000Z',
);
check( 'body', Client::body( $sample, '1001' ), $vector['raw'] );
check( 'signature', Client::sign( $vector['raw'], $vector['timestamp'], $vector['secret'] ), $vector['signature'] );

// Purchase.
$o = order( 1 );
do_action( 'woocommerce_payment_complete', 1 );
work();
check( 'an unpaid order is not sent', T::$sent, array() );
status( $o, 'processing' );
check( 'checkout itself sends nothing', T::$sent, array() );
work();
check( 'purchase delivered', events( $o ), array( 'wc:1:test-pakke:completed:1=sent' ) );
status( $o, 'completed' );
work();
work();
check( 'sent only once', count( T::$sent ), 1 );
$code = code_for( 'wc:1:test-pakke:completed:1' );
check( 'the code is encrypted on the order', false === strpos( json_encode( $o->stored ), $code ) );
check( 'the buyer sees the code', false !== strpos( page( $o ), $code ) );
check( 'the page links to the configured Eduars', false !== strpos( page( $o ), 'href="https://eduars.example.test/da-dk/konto/indloes/#kode=' . $code . '"' ) );
check( 'another customer sees nothing', page( $o, 8 ), '' );
check( 'a visitor sees nothing', page( $o, 0 ), '' );
check( 'a visitor with a wrong key sees nothing', page( $o, 0, 'wc_order_key2' ), '' );
check( 'the receipt link shows the code', false !== strpos( page( $o, 0, 'wc_order_key1' ), $code ) );
$o->customer = 0;
check( 'a visitor does not own a guest order', page( $o, 0 ), '' );
$o->customer = 7;

// Full refund, before and after the job has run.
status( $o, 'refunded' );
check( 'the code is hidden at once', page( $o ), '' );
work();
check( 'refund delivered', events( $o )[1], 'wc:1:test-pakke:refunded:1=sent' );
check( 'the code is removed', $o->stored[ Ledger::META ]['codes']['test-pakke']['box'], '' );

// Products without a code.
$o = order( 2, array( 21 => new WC_Order_Item_Stub( 999, 1, 100 ) ) );
status( $o, 'completed' );
check( 'an unrelated product queues nothing', T::$jobs, array() );

// Cancellation, then opened again.
$o = order( 3 );
status( $o, 'processing' );
work();
status( $o, 'cancelled' );
work();
status( $o, 'processing' );
work();
check(
	'cancelled and opened again',
	events( $o ),
	array( 'wc:3:test-pakke:completed:1=sent', 'wc:3:test-pakke:cancelled:1=sent', 'wc:3:test-pakke:completed:2=sent' )
);
check( 'a new code', false !== strpos( page( $o ), code_for( 'wc:3:test-pakke:completed:2' ) ) );

// Partial refund.
$o = order( 4, array( 41 => new WC_Order_Item_Stub( PRODUCT, 2, 200 ), 42 => new WC_Order_Item_Stub( OTHER, 1, 50 ) ) );
status( $o, 'completed' );
work();
$o->refunds = array( 42 => array( 1, 50 ) );
do_action( 'woocommerce_order_refunded', 4, 900 );
work();
check( 'only the refunded product is closed', array_slice( events( $o ), 2 ), array( 'wc:4:test-pakke-2:refunded:1=sent' ) );
$o->refunds[41] = array( 1, 100 );
do_action( 'woocommerce_order_refunded', 4, 901 );
work();
check( 'one of two units closes nothing', count( events( $o ) ), 3 );
$o->refunds[41] = array( 0, 200 );
do_action( 'woocommerce_order_refunded', 4, 902 );
work();
check( 'the whole amount closes it', events( $o )[3], 'wc:4:test-pakke:refunded:1=sent' );
unset( $o->refunds[41] );
do_action( 'woocommerce_refund_deleted', 902, 4 );
work();
check( 'a deleted refund opens it again', events( $o )[4], 'wc:4:test-pakke:completed:2=sent' );

// Lost answer: the same id again gives the code.
$o         = order( 5 );
T::$eduars = 'lost';
T::$sent   = array();
status( $o, 'processing' );
work();
check( 'waiting after a lost answer', events( $o ), array( 'wc:5:test-pakke:completed:1=waiting' ) );
check( 'the page says the code is on its way', false !== strpos( page( $o ), 'på vej' ) );
T::$eduars = 'up';
T::$jobs   = array( array( 0, Sync::HOOK, array( 5, false ) ) );
work();
check( 'an extra job does not skip the waiting time', count( T::$sent ), 1 );
work_later( $o );
check( 'delivered with the same body', T::$sent[0][1]['body'], T::$sent[1][1]['body'] );
check( 'the code is there', false !== strpos( page( $o ), code_for( 'wc:5:test-pakke:completed:1' ) ) );

// Eduars down: limited attempts, order events in order, then a manual retry.
$o         = order( 6 );
T::$eduars = 'down';
T::$sent   = array();
T::$notes  = array();
status( $o, 'processing' );
for ( $n = 0; $n < 20; $n++ ) {
	work();
	skip_wait( $o );
}
check( 'limited number of attempts', count( T::$sent ), count( Sync::DELAYS ) );
check( 'given up', events( $o ), array( 'wc:6:test-pakke:completed:1=failed' ) );
check( 'one private note', array( count( T::$notes ), T::$notes[0][1] ), array( 1, 0 ) );
T::$eduars = 'up';
do_action( 'woocommerce_order_action_' . Sync::ACTION, $o );
work();
check( 'manual retry with the same id', events( $o ), array( 'wc:6:test-pakke:completed:1=sent' ) );

// Refund while the purchase is still waiting: both are sent, in order.
$o         = order( 7 );
T::$eduars = 'down';
status( $o, 'processing' );
work();
status( $o, 'refunded' );
work();
T::$eduars = 'up';
work_later( $o );
check( 'purchase before refund', events( $o ), array( 'wc:7:test-pakke:completed:1=sent', 'wc:7:test-pakke:refunded:1=sent' ) );
check( 'no code after refund', array( page( $o ), $o->stored[ Ledger::META ]['codes']['test-pakke']['box'] ), array( '', '' ) );

// Wrong signature.
$o         = order( 8 );
T::$eduars = 'denied';
status( $o, 'processing' );
work();
check( 'refused events wait', events( $o ), array( 'wc:8:test-pakke:completed:1=waiting' ) );

// Cash on delivery, and a job that is already running.
$o         = order( 9 );
$o->method = 'cod';
status( $o, 'processing' );
work();
check( 'cash on delivery waits', events( $o ), array() );
status( $o, 'completed' );
T::$locked = true;
T::$jobs   = array( array( 0, Sync::HOOK, array( 9, false ) ) );
work();
check( 'a locked order is tried later', array( events( $o ), count( T::$jobs ) ), array( array(), 1 ) );
T::$locked = false;
work();
check( 'cash on delivery is sent when completed', events( $o ), array( 'wc:9:test-pakke:completed:1=sent' ) );

// Nothing secret in logs or notes, and only the needed fields are sent.
$text = json_encode( array( T::$logs, T::$notes ) );
check( 'nothing secret in logs or notes', 0 === preg_match( '/claim_|synthetic-test-secret|example\.test/', $text ) );
check( 'only these fields are sent', array_keys( json_decode( end( T::$sent )[1]['body'], true ) ), array( 'id', 'type', 'productCode', 'orderId', 'occurredAt' ) );

echo $failed ? "$failed af $checks kontroller fejlede\n" : "Alle $checks kontroller bestået\n";
exit( $failed ? 1 : 0 );
