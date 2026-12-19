<?php

namespace WGMSRM\Engines\OpenRouteService;

use WGMSRM\Classes\Config;
use WGMSRM\Engines\Contracts\DirectionsInterface;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class ORSDirections
 *
 * Implements OpenRouteService turn-by-turn routing provider with server-side proxy and transient cache.
 *
 * @since 2.0.0
 */
class ORSDirections implements DirectionsInterface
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
		return 'openrouteservice';
	}

	/**
	 * Display name.
	 *
	 * @return string
	 */
	public function getName(): string
	{
		return __('OpenRouteService (Directions)', 'gmap-embed');
	}

	/**
	 * Register client scripts.
	 *
	 * @return void
	 */
	public function registerAssets(): void
	{
		wp_register_script(
			'wgm-engine-ors-directions',
			WGM_PLUGIN_URL . 'public/assets/js/engines/ors/ors-directions.js',
			['wgm-engine-factory', 'jquery'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/ors/ors-directions.js'),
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
		wp_enqueue_script('wgm-engine-ors-directions');
		wp_localize_script('wgm-engine-ors-directions', 'wgm_ors_data', [
			'ajax_url'  => admin_url('admin-ajax.php'),
			'nonce'     => wp_create_nonce('wgm_ors_directions_nonce'),
			'cache_ttl' => absint($this->config->get('_wgm_route_cache_ttl', 7)),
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
			'cache_ttl' => absint($this->config->get('_wgm_route_cache_ttl', 7)),
		];
	}

	/**
	 * Register AJAX hooks.
	 *
	 * @return void
	 */
	protected function registerAjaxHooks(): void
	{
		add_action('wp_ajax_wgm_ors_directions', [$this, 'ajaxDirections']);
		add_action('wp_ajax_nopriv_wgm_ors_directions', [$this, 'ajaxDirections']);
	}

	/**
	 * AJAX Endpoint for OpenRouteService directions.
	 *
	 * @return void
	 */
	public function ajaxDirections(): void
	{
		if (!check_ajax_referer('wgm_ors_directions_nonce', 'nonce', false) && !check_ajax_referer('wgm_ajax_req', 'nonce', false)) {
			wp_send_json_error(['message' => __('Security check failed (invalid nonce).', 'gmap-embed')], 403);
		}

		$startLat = isset($_POST['start_lat']) ? floatval($_POST['start_lat']) : null;
		$startLng = isset($_POST['start_lng']) ? floatval($_POST['start_lng']) : null;
		$endLat   = isset($_POST['end_lat']) ? floatval($_POST['end_lat']) : null;
		$endLng   = isset($_POST['end_lng']) ? floatval($_POST['end_lng']) : null;
		$rawMode  = isset($_POST['travel_mode']) ? sanitize_text_field(wp_unslash($_POST['travel_mode'])) : 'DRIVING';
		$unitSys  = isset($_POST['unit_system']) ? sanitize_text_field(wp_unslash($_POST['unit_system'])) : 'METRIC';

		if ($startLat === null || $startLng === null || $endLat === null || $endLng === null) {
			wp_send_json_error(['message' => __('Origin and destination coordinates are required.', 'gmap-embed')]);
		}

		$mode = strtoupper(trim($rawMode));
		if (in_array($mode, ['WALKING', 'FOOT', 'WALK', 'PEDESTRIAN'], true)) {
			$mode = 'WALKING';
		} elseif (in_array($mode, ['BICYCLING', 'CYCLING', 'BIKE', 'BICYCLE'], true)) {
			$mode = 'BICYCLING';
		} elseif (in_array($mode, ['TRANSIT', 'BUS', 'TRAIN'], true)) {
			$mode = 'TRANSIT';
		} else {
			$mode = 'DRIVING';
		}

		$modeTitles = [
			'DRIVING'   => __('Driving Route (OpenRouteService)', 'gmap-embed'),
			'WALKING'   => __('Walking Route (OpenRouteService)', 'gmap-embed'),
			'BICYCLING' => __('Cycling Route (OpenRouteService)', 'gmap-embed'),
			'TRANSIT'   => __('Transit Route (OpenRouteService)', 'gmap-embed'),
		];
		$modeTitle = $modeTitles[$mode];

		// Optional waypoints
		$waypoints = [];
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Array elements are individually cast via floatval() below.
		$rawWaypoints = !empty($_POST['waypoints']) && is_array($_POST['waypoints']) ? wp_unslash($_POST['waypoints']) : [];
		foreach ($rawWaypoints as $wp) {
			if (isset($wp['lat'], $wp['lng'])) {
				$waypoints[] = [floatval($wp['lat']), floatval($wp['lng'])];
			}
		}

		// Map travel mode to ORS profile
		$profileMap = [
			'DRIVING'   => 'driving-car',
			'WALKING'   => 'foot-walking',
			'BICYCLING' => 'cycling-regular',
			'TRANSIT'   => 'driving-car',
		];
		$profile = $profileMap[$mode] ?? 'driving-car';

		// Generate partitioned cache key
		$cachePayload = "ors_v2|{$mode}|{$startLat},{$startLng}|" . wp_json_encode($waypoints) . "|{$endLat},{$endLng}|{$unitSys}";
		$cacheKey = 'wgm_ors_v2_' . md5($cachePayload);

		$cached = get_transient($cacheKey);
		if ($cached !== false && is_array($cached)) {
			wp_send_json_success([
				'source' => 'server_cache',
				'route'  => $cached,
			]);
		}

		$apiKey = (string) $this->config->get('_wgm_openrouteservice_api_key', '');
		if (empty($apiKey)) {
			wp_send_json_error(['message' => __('OpenRouteService API key is missing. Please configure it in Easy Map Builder Advanced Settings.', 'gmap-embed')]);
		}

		// Build GeoJSON coordinates array: [longitude, latitude]
		$coordinates = [
			[$startLng, $startLat],
		];
		foreach ($waypoints as $wp) {
			$coordinates[] = [$wp[1], $wp[0]];
		}
		$coordinates[] = [$endLng, $endLat];

		$url = "https://api.openrouteservice.org/v2/directions/{$profile}/geojson";

		$requestBody = [
			'coordinates'  => $coordinates,
			'instructions' => true,
			'preference'   => 'recommended',
			'units'        => 'm',
			'language'     => 'en',
		];

		$response = wp_safe_remote_post(esc_url_raw($url), [
			'timeout'    => 15,
			'user-agent' => 'WordPress-GMapEmbed/' . WGM_PLUGIN_VERSION . ' (' . esc_url(home_url()) . ')',
			'headers'    => [
				'Authorization' => $apiKey,
				'Content-Type'  => 'application/json; charset=utf-8',
				'Accept'        => 'application/json, application/geo+json',
			],
			'body'       => wp_json_encode($requestBody),
		]);

		if (is_wp_error($response)) {
			wp_send_json_error(['message' => $response->get_error_message()]);
		}

		$statusCode = wp_remote_retrieve_response_code($response);
		$body = wp_remote_retrieve_body($response);
		$data = json_decode($body, true);

		if ($statusCode !== 200) {
			/* translators: %d: HTTP status code returned by OpenRouteService API */
			$errMsg = $data['error']['message'] ?? sprintf(__('OpenRouteService returned error code %d.', 'gmap-embed'), $statusCode);
			wp_send_json_error(['message' => $errMsg]);
		}

		if (empty($data['features'][0]['geometry']['coordinates'])) {
			wp_send_json_error(['message' => __('No route found for the given locations.', 'gmap-embed')]);
		}

		$feature = $data['features'][0];
		$rawCoords = $feature['geometry']['coordinates']; // [[lng, lat], ...]
		$segment = $feature['properties']['segments'][0] ?? [];

		// Normalize coordinates to Leaflet/Google format: [[lat, lng], ...]
		$normalizedCoords = [];
		$minLat = 90.0;
		$maxLat = -90.0;
		$minLng = 180.0;
		$maxLng = -180.0;

		foreach ($rawCoords as $c) {
			$lat = (float) $c[1];
			$lng = (float) $c[0];
			$normalizedCoords[] = [$lat, $lng];

			if ($lat < $minLat) $minLat = $lat;
			if ($lat > $maxLat) $maxLat = $lat;
			if ($lng < $minLng) $minLng = $lng;
			if ($lng > $maxLng) $maxLng = $lng;
		}

		// Distance and duration formatting
		$totalMeters = (float) ($segment['distance'] ?? 0);
		$totalSeconds = (float) ($segment['duration'] ?? 0);

		if ($unitSys === 'IMPERIAL') {
			$distVal = $totalMeters * 0.000621371;
			$distText = sprintf('%.2f mi', $distVal);
		} else {
			$distVal = $totalMeters / 1000;
			$distText = sprintf('%.2f km', $distVal);
		}

		$totalIntSeconds = (int) round($totalSeconds);
		$hours = (int) floor($totalIntSeconds / 3600);
		$minutes = (int) round(($totalIntSeconds % 3600) / 60);
		if ($hours > 0) {
			/* translators: 1: number of hours, 2: number of minutes */
			$durText = sprintf(__('%1$d hr %2$d min', 'gmap-embed'), $hours, $minutes);
		} else {
			/* translators: %d: number of minutes */
			$durText = sprintf(__('%d min', 'gmap-embed'), max(1, $minutes));
		}

		// Normalize turn-by-turn steps
		$normalizedSteps = [];
		if (!empty($segment['steps']) && is_array($segment['steps'])) {
			foreach ($segment['steps'] as $st) {
				$stepMeters = (float) ($st['distance'] ?? 0);
				if ($unitSys === 'IMPERIAL') {
					$sDistText = sprintf('%.2f mi', $stepMeters * 0.000621371);
				} else {
					$sDistText = $stepMeters >= 1000 ? sprintf('%.2f km', $stepMeters / 1000) : sprintf('%d m', round($stepMeters));
				}

				$normalizedSteps[] = [
					'instruction' => sanitize_text_field($st['instruction'] ?? ''),
					'distance'    => $sDistText,
					'duration'    => sprintf('%d min', max(1, round(($st['duration'] ?? 0) / 60))),
					'type'        => (int) ($st['type'] ?? 0),
					'name'        => sanitize_text_field($st['name'] ?? ''),
				];
			}
		}

		$isTransit = ($mode === 'TRANSIT');
		$transitNotice = $isTransit ? __('Public transit timetable schedules (bus/train) are not available in OpenRouteService routing. Displaying driving route estimation.', 'gmap-embed') : '';
		$externalTransitUrl = $isTransit ? sprintf('https://www.google.com/maps/dir/?api=1&origin=%f,%f&destination=%f,%f&travelmode=transit', $startLat, $startLng, $endLat, $endLng) : '';

		$normalizedRoute = [
			'mode'                 => $mode,
			'mode_title'           => $modeTitle,
			'transit_notice'       => $transitNotice,
			'external_transit_url' => $externalTransitUrl,
			'coordinates'          => $normalizedCoords,
			'bounds'               => [
				'southwest' => ['lat' => $minLat, 'lng' => $minLng],
				'northeast' => ['lat' => $maxLat, 'lng' => $maxLng],
			],
			'distance'             => [
				'meters' => $totalMeters,
				'text'   => $distText,
			],
			'duration'             => [
				'seconds' => $totalSeconds,
				'text'    => $durText,
			],
			'steps'                => $normalizedSteps,
			'summary'              => $distText . ' (' . $durText . ')',
		];

		// Cache for configured TTL
		$ttlDays = absint($this->config->get('_wgm_route_cache_ttl', 7));
		set_transient($cacheKey, $normalizedRoute, $ttlDays * DAY_IN_SECONDS);

		wp_send_json_success([
			'source' => 'network',
			'route'  => $normalizedRoute,
		]);
	}
}

