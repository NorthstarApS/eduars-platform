<?php
namespace SkoleABC\Eduars;

defined( 'ABSPATH' ) || exit;

/** Signs one event and sends it. Follows docs/SKOLEABC_WEBHOOK_CONTRACT.md. */
final class Client {
	public static function sign( string $raw, string $timestamp, string $secret ): string {
		return hash_hmac( 'sha256', $timestamp . '.' . $raw, $secret );
	}

	/** The buyer's e-mail is left out: the order number alone decides which purchase is meant. */
	public static function body( array $event, string $order_id ): string {
		return (string) wp_json_encode(
			array(
				'id'          => $event['id'],
				'type'        => $event['type'],
				'productCode' => $event['code'],
				'orderId'     => $order_id,
				'occurredAt'  => $event['at'],
			),
			JSON_UNESCAPED_SLASHES
		);
	}

	/**
	 * @return array{ok: bool, token: string, revoked: bool, reason: string} reason is safe to log.
	 */
	public static function send( array $event, string $order_id ): array {
		$raw       = self::body( $event, $order_id );
		$timestamp = sprintf( '%.0f', microtime( true ) * 1000 );
		$response  = wp_remote_post(
			Config::endpoint(),
			array(
				'timeout'             => 10,
				'redirection'         => 0,
				'limit_response_size' => 65536,
				'headers'             => array(
					'Content-Type'       => 'application/json',
					'X-Eduars-Timestamp' => $timestamp,
					'X-Eduars-Signature' => self::sign( $raw, $timestamp, Config::secret() ),
				),
				'body'                => $raw,
			)
		);
		if ( is_wp_error( $response ) ) {
			// Only the code. The message may contain the address.
			return self::failed( 'network:' . $response->get_error_code() );
		}
		return self::read( (int) wp_remote_retrieve_response_code( $response ), (string) wp_remote_retrieve_body( $response ), $event['type'] );
	}

	public static function read( int $status, string $body, string $type ): array {
		$answer = json_decode( $body, true );
		if ( 200 !== $status || ! is_array( $answer ) || true !== ( $answer['ok'] ?? null ) ) {
			return self::failed( 'http:' . $status );
		}
		$token = $answer['claimToken'] ?? '';
		if ( ! is_string( $token ) || 1 !== preg_match( '/^claim_[A-Za-z0-9_-]{8,200}$/D', $token ) ) {
			$token = '';
		}
		$revoked = true === ( $answer['revoked'] ?? null );
		if ( 'purchase.completed' === $type && '' === $token && ! $revoked && true !== ( $answer['duplicate'] ?? null ) ) {
			return self::failed( 'no-code' );
		}
		return array(
			'ok'      => true,
			'token'   => $token,
			'revoked' => $revoked,
			'reason'  => '',
		);
	}

	private static function failed( string $reason ): array {
		return array(
			'ok'      => false,
			'token'   => '',
			'revoked' => false,
			'reason'  => $reason,
		);
	}
}
