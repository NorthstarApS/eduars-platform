<?php
/**
 * UDKAST. Filen indlæses ikke af pluginet, og der sendes ingen mail.
 *
 * Mailen linker til ordresiden i stedet for at indeholde koden. Så havner koden ikke i maillogs, og
 * den forsvinder for køberen, hvis ordren refunderes.
 *
 * @var WC_Order $order
 */

defined( 'ABSPATH' ) || exit;

$link = $order->get_customer_id() ? $order->get_view_order_url() : $order->get_checkout_order_received_url();
?>
<p><?php esc_html_e( 'Hej', 'skoleabc-eduars' ); ?></p>
<p><?php esc_html_e( 'Tak for dit køb. Din kode til Eduars er klar på ordresiden.', 'skoleabc-eduars' ); ?></p>
<p><a href="<?php echo esc_url( $link ); ?>"><?php esc_html_e( 'Se din kode', 'skoleabc-eduars' ); ?></a></p>
<p><?php esc_html_e( 'Koden kan bruges af én lærer. Del den ikke med andre.', 'skoleabc-eduars' ); ?></p>
