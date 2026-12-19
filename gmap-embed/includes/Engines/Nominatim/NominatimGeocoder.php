<?php

namespace WGMSRM\Engines\Nominatim;

use WGMSRM\Classes\Config;
use WGMSRM\Engines\Contracts\GeocoderInterface;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class NominatimGeocoder
 *
 * Implements server-side proxy, caching, and rate-limiting for Nominatim / OpenStreetMap.
 *
 * @since 2.0.0
 */
class NominatimGeocoder implements GeocoderInterface
{
	/**
	 * Config instance.
	 *
	 * @var Config
	 */
	protected $config;

	/**
	 * Constructor.
	 *
	 * @param Config $config
	 */
	public function __construct(Config $config)
	{
		$this->config = $config;
		$this->registerAjaxHooks();
	}

	/**
	 * Unique identifier.
	 *
	 * @return string
	 */
	public function getId(): string
	{
		return 'nominatim';
	}

	/**
	 * Human-readable display name.
	 *
	 * @return string
	 */
	public function getName(): string
	{
		return __('Nominatim / OpenStreetMap (Free, Caching Enabled)', 'gmap-embed');
	}

	/**
	 * Register client scripts.
	 *
	 * @return void
	 */
	public function registerAssets(): void
	{
		wp_register_script(
			'wgm-engine-nominatim-geocoder',
			WGM_PLUGIN_URL . 'public/assets/js/engines/nominatim/nominatim-geocoder.js',
			['wgm-engine-factory', 'jquery'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/nominatim/nominatim-geocoder.js'),
			true
		);
	}

	/**
	 * Enqueue client scripts and localizations.
	 *
	 * @return void
	 */
	public function enqueueAssets(): void
	{
		wp_enqueue_script('wgm-engine-nominatim-geocoder');
		wp_localize_script('wgm-engine-nominatim-geocoder', 'wgm_nominatim_data', [
			'ajax_url'   => admin_url('admin-ajax.php'),
			'nonce'      => wp_create_nonce('wgm_nominatim_geocode_nonce'),
			'cache_ttl'  => absint($this->config->get('_wgm_nominatim_cache_ttl', 30)),
		]);
	}

	/**
	 * Get localized configuration.
	 *
	 * @return array
	 */
	public function getLocalizedConfig(): array
	{
		return [
			'id'        => $this->getId(),
			'name'      => $this->getName(),
			'cache_ttl' => absint($this->config->get('_wgm_nominatim_cache_ttl', 30)),
		];
	}

	/**
	 * Register AJAX endpoints.
	 *
	 * @return void
	 */
	protected function registerAjaxHooks(): void
	{
		add_action('wp_ajax_wgm_nominatim_geocode', [$this, 'ajaxGeocode']);
		add_action('wp_ajax_nopriv_wgm_nominatim_geocode', [$this, 'ajaxGeocode']);

		add_action('wp_ajax_wgm_nominatim_reverse', [$this, 'ajaxReverseGeocode']);
		add_action('wp_ajax_nopriv_wgm_nominatim_reverse', [$this, 'ajaxReverseGeocode']);
	}

	/**
	 * AJAX endpoint for Forward Geocoding (Address -> Lat/Lng).
	 *
	 * @return void
	 */
	public function ajaxGeocode(): void
	{
		if (!check_ajax_referer('wgm_nominatim_geocode_nonce', 'nonce', false) && !check_ajax_referer('wgm_ajax_req', 'nonce', false)) {
			wp_send_json_error(['message' => __('Security check failed (invalid nonce).', 'gmap-embed')], 403);
		}

		$query = isset($_POST['query']) ? sanitize_text_field(wp_unslash($_POST['query'])) : '';
		if (empty($query)) {
			wp_send_json_error(['message' => __('Query string is empty.', 'gmap-embed')]);
		}

		// Check Server-Side Transient Cache (Tier 2)
		$cacheKey = NominatimCache::generateKey($query, 'search');
		$cached = NominatimCache::get($cacheKey);
		if ($cached !== null) {
			wp_send_json_success([
				'source'  => 'server_cache',
				'results' => $cached,
			]);
		}

		// Enforce Rate Limiting (Strict OSM Policy: Max 1 request/sec per IP)
		$ip = isset($_SERVER['REMOTE_ADDR']) ? sanitize_text_field(wp_unslash($_SERVER['REMOTE_ADDR'])) : 'unknown';
		$rateLimitKey = 'wgm_nom_rate_' . md5($ip);
		if (get_transient($rateLimitKey) !== false) {
			// Back-off for 1.1s to guarantee strictly >= 1.0s spacing between outbound requests
			usleep(1100000);
		}
		set_transient($rateLimitKey, 1, 1);

		// Execute Remote Request with SSRF protection and required User-Agent
		$url = add_query_arg([
			'format'          => 'json',
			'q'               => $query,
			'limit'           => 5,
			'addressdetails'  => 1,
		], 'https://nominatim.openstreetmap.org/search');

		$userAgent = 'WordPress-GMapEmbed/' . WGM_PLUGIN_VERSION . ' (' . esc_url(home_url()) . ')';

		$response = wp_safe_remote_get(esc_url_raw($url), [
			'timeout'    => 10,
			'user-agent' => $userAgent,
			'headers'    => [
				'Accept' => 'application/json',
			],
		]);

		$statusCode = is_wp_error($response) ? 0 : wp_remote_retrieve_response_code($response);

		// If rate-limited by Nominatim (HTTP 429), back off 1.2s and retry once automatically
		if ($statusCode === 429) {
			usleep(1200000);
			$response = wp_safe_remote_get(esc_url_raw($url), [
				'timeout'    => 10,
				'user-agent' => $userAgent,
				'headers'    => [
					'Accept' => 'application/json',
				],
			]);
			if (!is_wp_error($response)) {
				$statusCode = wp_remote_retrieve_response_code($response);
			}
		}

		if (is_wp_error($response)) {
			wp_send_json_error([
				'message' => $response->get_error_message(),
			]);
		}

		if ($statusCode === 429 || $statusCode === 403) {
			wp_send_json_error([
				'message' => __('Nominatim geocoding rate limit reached (max 1 request/second). Please wait a moment before searching again, or select LocationIQ in settings for higher request limits.', 'gmap-embed'),
			]);
		} elseif ($statusCode !== 200) {
			wp_send_json_error([
				/* translators: %d: HTTP status code returned by Nominatim server */
				'message' => sprintf(__('Nominatim server returned status code %d.', 'gmap-embed'), $statusCode),
			]);
		}

		$body = wp_remote_retrieve_body($response);
		$data = json_decode($body, true);

		if (!is_array($data)) {
			wp_send_json_error(['message' => __('Invalid JSON response from geocoder.', 'gmap-embed')]);
		}

		// Normalize results into canonical format
		$normalized = [];
		foreach ($data as $item) {
			$normalized[] = [
				'lat'          => (float) $item['lat'],
				'lng'          => (float) $item['lon'],
				'display_name' => sanitize_text_field($item['display_name']),
				'type'         => isset($item['type']) ? sanitize_text_field($item['type']) : '',
			];
		}

		// Store in Transient Cache (Tier 2)
		$ttlDays = absint($this->config->get('_wgm_nominatim_cache_ttl', 30));
		NominatimCache::set($cacheKey, $normalized, $ttlDays);

		wp_send_json_success([
			'source'  => 'network',
			'results' => $normalized,
		]);
	}

	/**
	 * AJAX endpoint for Reverse Geocoding (Lat/Lng -> Address).
	 *
	 * @return void
	 */
	public function ajaxReverseGeocode(): void
	{
		if (!check_ajax_referer('wgm_nominatim_geocode_nonce', 'nonce', false) && !check_ajax_referer('wgm_ajax_req', 'nonce', false)) {
			wp_send_json_error(['message' => __('Security check failed (invalid nonce).', 'gmap-embed')], 403);
		}

		$lat = isset($_POST['lat']) ? floatval($_POST['lat']) : null;
		$lng = isset($_POST['lng']) ? floatval($_POST['lng']) : null;

		if ($lat === null || $lng === null) {
			wp_send_json_error(['message' => __('Coordinates are missing.', 'gmap-embed')]);
		}

		$cacheKey = NominatimCache::generateKey("{$lat},{$lng}", 'reverse');
		$cached = NominatimCache::get($cacheKey);
		if ($cached !== null) {
			wp_send_json_success([
				'source'  => 'server_cache',
				'address' => $cached['display_name'] ?? '',
			]);
		}

		// Enforce Rate Limiting (Strict OSM Policy: Max 1 request/sec per IP)
		$ip = isset($_SERVER['REMOTE_ADDR']) ? sanitize_text_field(wp_unslash($_SERVER['REMOTE_ADDR'])) : 'unknown';
		$rateLimitKey = 'wgm_nom_rate_' . md5($ip);
		if (get_transient($rateLimitKey) !== false) {
			// Back-off for 1.1s to guarantee strictly >= 1.0s spacing between outbound requests
			usleep(1100000);
		}
		set_transient($rateLimitKey, 1, 1);

		$url = add_query_arg([
			'format' => 'json',
			'lat'    => $lat,
			'lon'    => $lng,
		], 'https://nominatim.openstreetmap.org/reverse');

		$userAgent = 'WordPress-GMapEmbed/' . WGM_PLUGIN_VERSION . ' (' . esc_url(home_url()) . ')';

		$response = wp_safe_remote_get(esc_url_raw($url), [
			'timeout'    => 10,
			'user-agent' => $userAgent,
			'headers'    => [
				'Accept' => 'application/json',
			],
		]);

		$statusCode = is_wp_error($response) ? 0 : wp_remote_retrieve_response_code($response);

		// If rate-limited by Nominatim (HTTP 429), back off 1.2s and retry once automatically
		if ($statusCode === 429) {
			usleep(1200000);
			$response = wp_safe_remote_get(esc_url_raw($url), [
				'timeout'    => 10,
				'user-agent' => $userAgent,
				'headers'    => [
					'Accept' => 'application/json',
				],
			]);
			if (!is_wp_error($response)) {
				$statusCode = wp_remote_retrieve_response_code($response);
			}
		}

		if (is_wp_error($response)) {
			wp_send_json_error(['message' => $response->get_error_message()]);
		}

		if ($statusCode === 429 || $statusCode === 403) {
			wp_send_json_error([
				'message' => __('Nominatim geocoding rate limit reached (max 1 request/second). Please wait a moment before searching again, or select LocationIQ in settings for higher request limits.', 'gmap-embed'),
			]);
		} elseif ($statusCode !== 200) {
			wp_send_json_error([
				/* translators: %d: HTTP status code returned by Nominatim server */
				'message' => sprintf(__('Nominatim server returned status code %d.', 'gmap-embed'), $statusCode),
			]);
		}

		$body = wp_remote_retrieve_body($response);
		$data = json_decode($body, true);

		if (!is_array($data) || empty($data['display_name'])) {
			wp_send_json_error(['message' => __('Address not found.', 'gmap-embed')]);
		}

		$address = sanitize_text_field($data['display_name']);
		$ttlDays = absint($this->config->get('_wgm_nominatim_cache_ttl', 30));
		NominatimCache::set($cacheKey, ['display_name' => $address], $ttlDays);

		wp_send_json_success([
			'source'  => 'network',
			'address' => $address,
		]);
	}
}

