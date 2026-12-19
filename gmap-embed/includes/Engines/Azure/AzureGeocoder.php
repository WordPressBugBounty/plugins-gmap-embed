<?php

namespace WGMSRM\Engines\Azure;

use WGMSRM\Classes\Config;
use WGMSRM\Engines\Contracts\GeocoderInterface;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class AzureGeocoder
 *
 * Implements Microsoft Azure Maps Search Address forward & reverse geocoding provider
 * with server-side proxy and transient cache.
 *
 * @since 2.0.0
 */
class AzureGeocoder implements GeocoderInterface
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
		return 'azure';
	}

	/**
	 * Display name.
	 *
	 * @return string
	 */
	public function getName(): string
	{
		return __('Microsoft Azure Maps (Enterprise Search & Autocomplete)', 'gmap-embed');
	}

	/**
	 * Register client scripts.
	 *
	 * @return void
	 */
	public function registerAssets(): void
	{
		wp_register_script(
			'wgm-engine-azure-geocoder',
			WGM_PLUGIN_URL . 'public/assets/js/engines/azure/azure-geocoder.js',
			['wgm-engine-factory', 'jquery'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/azure/azure-geocoder.js'),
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
		wp_enqueue_script('wgm-engine-azure-geocoder');
		wp_localize_script('wgm-engine-azure-geocoder', 'wgm_azure_geocoder_data', [
			'ajax_url'  => admin_url('admin-ajax.php'),
			'nonce'     => wp_create_nonce('wgm_azure_geocode_nonce'),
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
		add_action('wp_ajax_wgm_azure_geocode', [$this, 'ajaxGeocode']);
		add_action('wp_ajax_nopriv_wgm_azure_geocode', [$this, 'ajaxGeocode']);

		add_action('wp_ajax_wgm_azure_reverse', [$this, 'ajaxReverseGeocode']);
		add_action('wp_ajax_nopriv_wgm_azure_reverse', [$this, 'ajaxReverseGeocode']);
	}

	/**
	 * AJAX endpoint for Azure Maps forward address search.
	 *
	 * @return void
	 */
	public function ajaxGeocode(): void
	{
		if (!check_ajax_referer('wgm_azure_geocode_nonce', 'nonce', false) && !check_ajax_referer('wgm_ajax_req', 'nonce', false)) {
			wp_send_json_error(['message' => __('Security check failed (invalid nonce).', 'gmap-embed')], 403);
		}

		$query = isset($_POST['query']) ? sanitize_text_field(wp_unslash($_POST['query'])) : '';
		if (empty($query)) {
			wp_send_json_error(['message' => __('Query string is empty.', 'gmap-embed')]);
		}

		$cacheKey = 'wgm_az_geo_' . md5('search_' . strtolower(trim($query)));
		$cached = get_transient($cacheKey);
		if ($cached !== false && is_array($cached)) {
			wp_send_json_success([
				'source'  => 'server_cache',
				'results' => $cached,
			]);
		}

		$subKey = (string) $this->config->get('_wgm_azure_subscription_key', '');
		if (empty($subKey)) {
			wp_send_json_error(['message' => __('Azure Maps Subscription Key is missing. Please configure it in Easy Map Builder Advanced Settings.', 'gmap-embed')]);
		}

		$url = add_query_arg([
			'api-version'      => '1.0',
			'subscription-key' => rawurlencode($subKey),
			'query'            => rawurlencode($query),
			'limit'            => 5,
		], 'https://atlas.microsoft.com/search/address/json');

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

		$code = wp_remote_retrieve_response_code($response);
		$body = wp_remote_retrieve_body($response);
		$data = json_decode($body, true);

		if ($code !== 200 || !is_array($data) || empty($data['results'])) {
			/* translators: %d: HTTP status code returned by Azure Maps Geocoder */
			wp_send_json_error(['message' => sprintf(__('Azure Maps Geocode returned HTTP %d or empty results.', 'gmap-embed'), $code)]);
		}

		$normalized = [];
		foreach ($data['results'] as $item) {
			if (empty($item['position']['lat']) || empty($item['position']['lon'])) {
				continue;
			}

			$addr = $item['address'] ?? [];
			$normalized[] = [
				'place_id'     => $item['id'] ?? md5($item['position']['lat'] . $item['position']['lon']),
				'lat'          => (string) $item['position']['lat'],
				'lng'          => (string) $item['position']['lon'],
				'display_name' => $addr['freeformAddress'] ?? ($item['position']['lat'] . ', ' . $item['position']['lon']),
				'address'      => [
					'road'         => $addr['streetName'] ?? '',
					'city'         => $addr['municipality'] ?? '',
					'state'        => $addr['countrySubdivision'] ?? '',
					'postcode'     => $addr['postalCode'] ?? '',
					'country'      => $addr['country'] ?? '',
					'country_code' => $addr['countryCode'] ?? '',
				],
			];
		}

		$ttlDays = absint($this->config->get('_wgm_nominatim_cache_ttl', 30));
		set_transient($cacheKey, $normalized, $ttlDays * DAY_IN_SECONDS);

		wp_send_json_success([
			'source'  => 'azure_live',
			'results' => $normalized,
		]);
	}

	/**
	 * AJAX endpoint for Azure Maps reverse geocoding.
	 *
	 * @return void
	 */
	public function ajaxReverseGeocode(): void
	{
		if (!check_ajax_referer('wgm_azure_geocode_nonce', 'nonce', false) && !check_ajax_referer('wgm_ajax_req', 'nonce', false)) {
			wp_send_json_error(['message' => __('Security check failed (invalid nonce).', 'gmap-embed')], 403);
		}

		$lat = isset($_POST['lat']) ? floatval($_POST['lat']) : 0.0;
		$lng = isset($_POST['lng']) ? floatval($_POST['lng']) : 0.0;

		if ($lat === 0.0 && $lng === 0.0) {
			wp_send_json_error(['message' => __('Invalid latitude/longitude.', 'gmap-embed')]);
		}

		$cacheKey = 'wgm_az_geo_rev_' . md5(round($lat, 5) . '_' . round($lng, 5));
		$cached = get_transient($cacheKey);
		if ($cached !== false && is_array($cached)) {
			wp_send_json_success([
				'source' => 'server_cache',
				'result' => $cached,
			]);
		}

		$subKey = (string) $this->config->get('_wgm_azure_subscription_key', '');
		if (empty($subKey)) {
			wp_send_json_error(['message' => __('Azure Maps Subscription Key is missing.', 'gmap-embed')]);
		}

		$url = add_query_arg([
			'api-version'      => '1.0',
			'subscription-key' => rawurlencode($subKey),
			'query'            => $lat . ',' . $lng,
		], 'https://atlas.microsoft.com/search/address/reverse/json');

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

		$code = wp_remote_retrieve_response_code($response);
		$body = wp_remote_retrieve_body($response);
		$data = json_decode($body, true);

		if ($code !== 200 || !is_array($data) || empty($data['addresses'][0])) {
			/* translators: %d: HTTP status code returned by Azure Maps Reverse Geocoder */
			wp_send_json_error(['message' => sprintf(__('Azure Maps Reverse Geocode returned HTTP %d or empty results.', 'gmap-embed'), $code)]);
		}

		$first = $data['addresses'][0];
		$addr = $first['address'] ?? [];
		$res = [
			'lat'          => (string) $lat,
			'lng'          => (string) $lng,
			'display_name' => $addr['freeformAddress'] ?? ($lat . ', ' . $lng),
			'address'      => [
				'road'         => $addr['streetName'] ?? '',
				'city'         => $addr['municipality'] ?? '',
				'state'        => $addr['countrySubdivision'] ?? '',
				'postcode'     => $addr['postalCode'] ?? '',
				'country'      => $addr['country'] ?? '',
				'country_code' => $addr['countryCode'] ?? '',
			],
		];

		$ttlDays = absint($this->config->get('_wgm_nominatim_cache_ttl', 30));
		set_transient($cacheKey, $res, $ttlDays * DAY_IN_SECONDS);

		wp_send_json_success([
			'source' => 'azure_live',
			'result' => $res,
		]);
	}
}

