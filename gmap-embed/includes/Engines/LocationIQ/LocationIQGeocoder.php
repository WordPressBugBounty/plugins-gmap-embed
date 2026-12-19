<?php

namespace WGMSRM\Engines\LocationIQ;

use WGMSRM\Classes\Config;
use WGMSRM\Engines\Contracts\GeocoderInterface;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class LocationIQGeocoder
 *
 * Implements LocationIQ forward & reverse geocoding provider with server-side proxy and transient cache.
 *
 * @since 2.0.0
 */
class LocationIQGeocoder implements GeocoderInterface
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
		return 'locationiq';
	}

	/**
	 * Display name.
	 *
	 * @return string
	 */
	public function getName(): string
	{
		return __('LocationIQ (Places & Geocoding)', 'gmap-embed');
	}

	/**
	 * Register client scripts.
	 *
	 * @return void
	 */
	public function registerAssets(): void
	{
		wp_register_script(
			'wgm-engine-locationiq-geocoder',
			WGM_PLUGIN_URL . 'public/assets/js/engines/locationiq/locationiq-geocoder.js',
			['wgm-engine-factory', 'jquery'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/locationiq/locationiq-geocoder.js'),
			true
		);
	}

	/**
	 * Enqueue client scripts.
	 *
	 * @return void
	 */
	public function enqueueAssets(): void
	{
		wp_enqueue_script('wgm-engine-locationiq-geocoder');
		wp_localize_script('wgm-engine-locationiq-geocoder', 'wgm_locationiq_data', [
			'ajax_url'  => admin_url('admin-ajax.php'),
			'nonce'     => wp_create_nonce('wgm_locationiq_geocode_nonce'),
			'cache_ttl' => absint($this->config->get('_wgm_nominatim_cache_ttl', 30)),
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
	 * Register AJAX hooks.
	 *
	 * @return void
	 */
	protected function registerAjaxHooks(): void
	{
		add_action('wp_ajax_wgm_locationiq_geocode', [$this, 'ajaxGeocode']);
		add_action('wp_ajax_nopriv_wgm_locationiq_geocode', [$this, 'ajaxGeocode']);

		add_action('wp_ajax_wgm_locationiq_reverse', [$this, 'ajaxReverseGeocode']);
		add_action('wp_ajax_nopriv_wgm_locationiq_reverse', [$this, 'ajaxReverseGeocode']);
	}

	/**
	 * AJAX endpoint for LocationIQ forward geocode.
	 *
	 * @return void
	 */
	public function ajaxGeocode(): void
	{
		if (!check_ajax_referer('wgm_locationiq_geocode_nonce', 'nonce', false) && !check_ajax_referer('wgm_ajax_req', 'nonce', false)) {
			wp_send_json_error(['message' => __('Security check failed (invalid nonce).', 'gmap-embed')], 403);
		}

		$query = isset($_POST['query']) ? sanitize_text_field(wp_unslash($_POST['query'])) : '';
		if (empty($query)) {
			wp_send_json_error(['message' => __('Query string is empty.', 'gmap-embed')]);
		}

		$cacheKey = 'wgm_liq_' . md5('search_' . strtolower(trim($query)));
		$cached = get_transient($cacheKey);
		if ($cached !== false && is_array($cached)) {
			wp_send_json_success([
				'source'  => 'server_cache',
				'results' => $cached,
			]);
		}

		$apiKey = (string) $this->config->get('_wgm_locationiq_api_key', '');
		if (empty($apiKey)) {
			wp_send_json_error(['message' => __('LocationIQ API Access Token is missing. Please configure it in Easy Map Builder Advanced Settings.', 'gmap-embed')]);
		}

		$url = add_query_arg([
			'key'            => rawurlencode($apiKey),
			'q'              => rawurlencode($query),
			'format'         => 'json',
			'limit'          => 5,
			'addressdetails' => 1,
		], 'https://us1.locationiq.com/v1/search');

		$response = wp_safe_remote_get(esc_url_raw($url), [
			'timeout'    => 10,
			'user-agent' => 'WordPress-GMapEmbed/' . WGM_PLUGIN_VERSION . ' (' . esc_url(home_url()) . ')',
			'headers'    => [
				'Accept' => 'application/json',
			],
		]);

		if (is_wp_error($response)) {
			wp_send_json_error(['message' => $response->get_error_message()]);
		}

		$statusCode = wp_remote_retrieve_response_code($response);
		$body = wp_remote_retrieve_body($response);
		$data = json_decode($body, true);

		if ($statusCode !== 200) {
			/* translators: %d: HTTP status code returned by LocationIQ API */
			$errMsg = $data['error'] ?? sprintf(__('LocationIQ returned status code %d.', 'gmap-embed'), $statusCode);
			wp_send_json_error(['message' => $errMsg]);
		}

		if (!is_array($data)) {
			wp_send_json_error(['message' => __('Invalid response from geocoder.', 'gmap-embed')]);
		}

		$normalized = [];
		foreach ($data as $item) {
			$normalized[] = [
				'lat'          => (float) $item['lat'],
				'lng'          => (float) $item['lon'],
				'display_name' => sanitize_text_field($item['display_name']),
				'type'         => isset($item['type']) ? sanitize_text_field($item['type']) : '',
			];
		}

		$ttlDays = absint($this->config->get('_wgm_nominatim_cache_ttl', 30));
		set_transient($cacheKey, $normalized, $ttlDays * DAY_IN_SECONDS);

		wp_send_json_success([
			'source'  => 'network',
			'results' => $normalized,
		]);
	}

	/**
	 * AJAX endpoint for LocationIQ reverse geocode.
	 *
	 * @return void
	 */
	public function ajaxReverseGeocode(): void
	{
		if (!check_ajax_referer('wgm_locationiq_geocode_nonce', 'nonce', false) && !check_ajax_referer('wgm_ajax_req', 'nonce', false)) {
			wp_send_json_error(['message' => __('Security check failed (invalid nonce).', 'gmap-embed')], 403);
		}

		$lat = isset($_POST['lat']) ? floatval($_POST['lat']) : null;
		$lng = isset($_POST['lng']) ? floatval($_POST['lng']) : null;

		if ($lat === null || $lng === null) {
			wp_send_json_error(['message' => __('Coordinates are missing.', 'gmap-embed')]);
		}

		$cacheKey = 'wgm_liq_rev_' . md5("{$lat},{$lng}");
		$cached = get_transient($cacheKey);
		if ($cached !== false && is_array($cached)) {
			wp_send_json_success([
				'source'  => 'server_cache',
				'address' => $cached['display_name'] ?? '',
			]);
		}

		$apiKey = (string) $this->config->get('_wgm_locationiq_api_key', '');
		if (empty($apiKey)) {
			wp_send_json_error(['message' => __('LocationIQ API Access Token is missing. Please configure it in Easy Map Builder Advanced Settings.', 'gmap-embed')]);
		}

		$url = add_query_arg([
			'key'    => rawurlencode($apiKey),
			'lat'    => $lat,
			'lon'    => $lng,
			'format' => 'json',
		], 'https://us1.locationiq.com/v1/reverse');

		$response = wp_safe_remote_get(esc_url_raw($url), [
			'timeout'    => 10,
			'user-agent' => 'WordPress-GMapEmbed/' . WGM_PLUGIN_VERSION . ' (' . esc_url(home_url()) . ')',
		]);

		if (is_wp_error($response)) {
			wp_send_json_error(['message' => $response->get_error_message()]);
		}

		$body = wp_remote_retrieve_body($response);
		$data = json_decode($body, true);

		if (!is_array($data) || empty($data['display_name'])) {
			wp_send_json_error(['message' => __('Address not found.', 'gmap-embed')]);
		}

		$address = sanitize_text_field($data['display_name']);
		$ttlDays = absint($this->config->get('_wgm_nominatim_cache_ttl', 30));
		set_transient($cacheKey, ['display_name' => $address], $ttlDays * DAY_IN_SECONDS);

		wp_send_json_success([
			'source'  => 'network',
			'address' => $address,
		]);
	}
}

