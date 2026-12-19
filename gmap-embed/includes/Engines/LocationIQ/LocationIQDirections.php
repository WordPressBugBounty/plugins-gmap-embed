<?php

namespace WGMSRM\Engines\LocationIQ;

use WGMSRM\Classes\Config;
use WGMSRM\Engines\Contracts\DirectionsInterface;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class LocationIQDirections
 *
 * Implements LocationIQ Directions API routing provider with server-side proxy and transient cache.
 *
 * @since 2.0.0
 */
class LocationIQDirections implements DirectionsInterface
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
		return __('LocationIQ (Turn-by-Turn Directions)', 'gmap-embed');
	}

	/**
	 * Register client scripts.
	 *
	 * @return void
	 */
	public function registerAssets(): void
	{
		wp_register_script(
			'wgm-engine-locationiq-directions',
			WGM_PLUGIN_URL . 'public/assets/js/engines/locationiq/locationiq-directions.js',
			['wgm-engine-factory', 'jquery'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/locationiq/locationiq-directions.js'),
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
		wp_enqueue_script('wgm-engine-locationiq-directions');
		wp_localize_script('wgm-engine-locationiq-directions', 'wgm_locationiq_directions_data', [
			'ajax_url'  => admin_url('admin-ajax.php'),
			'nonce'     => wp_create_nonce('wgm_locationiq_directions_nonce'),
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
			'has_key'   => !empty($this->config->get('_wgm_locationiq_api_key', '')),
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
		add_action('wp_ajax_wgm_locationiq_directions', [$this, 'ajaxDirections']);
		add_action('wp_ajax_nopriv_wgm_locationiq_directions', [$this, 'ajaxDirections']);
	}

	/**
	 * AJAX Endpoint for LocationIQ directions.
	 *
	 * @return void
	 */
	public function ajaxDirections(): void
	{
		if (!check_ajax_referer('wgm_locationiq_directions_nonce', 'nonce', false) && !check_ajax_referer('wgm_ajax_req', 'nonce', false)) {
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
			'DRIVING'   => __('Driving Route (LocationIQ)', 'gmap-embed'),
			'WALKING'   => __('Walking Route (LocationIQ)', 'gmap-embed'),
			'BICYCLING' => __('Cycling Route (LocationIQ)', 'gmap-embed'),
			'TRANSIT'   => __('Transit Route (LocationIQ)', 'gmap-embed'),
		];
		$modeTitle = $modeTitles[$mode];

		$apiKey = (string) $this->config->get('_wgm_locationiq_api_key', '');
		if (empty($apiKey)) {
			wp_send_json_error(['message' => __('LocationIQ Access Token is missing. Please configure it in Easy Map Builder Settings.', 'gmap-embed')]);
		}

		$waypoints = [];
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Array elements are individually cast via floatval() below.
		$rawWaypoints = !empty($_POST['waypoints']) && is_array($_POST['waypoints']) ? wp_unslash($_POST['waypoints']) : [];
		foreach ($rawWaypoints as $wp) {
			if (isset($wp['lat'], $wp['lng'])) {
				$waypoints[] = [floatval($wp['lat']), floatval($wp['lng'])];
			}
		}

		// Map travel mode to LocationIQ profiles
		$profileMap = [
			'DRIVING'   => 'driving',
			'WALKING'   => 'walking',
			'BICYCLING' => 'cycling',
			'TRANSIT'   => 'driving',
		];
		$profile = $profileMap[$mode] ?? 'driving';

		// Generate partitioned cache key
		$cachePayload = "liq_dir_v2|{$mode}|{$startLat},{$startLng}|" . wp_json_encode($waypoints) . "|{$endLat},{$endLng}|{$unitSys}|" . md5($apiKey);
		$cacheKey = 'wgm_liq_dir_v2_' . md5($cachePayload);

		$cached = get_transient($cacheKey);
		if ($cached !== false && is_array($cached)) {
			wp_send_json_success([
				'source' => 'server_cache',
				'route'  => $cached,
			]);
		}

		// Build coordinates string: lon1,lat1;lon2,lat2;... (LocationIQ expects lng,lat)
		$coordsParts = ["{$startLng},{$startLat}"];
		foreach ($waypoints as $wp) {
			$coordsParts[] = "{$wp[1]},{$wp[0]}";
		}
		$coordsParts[] = "{$endLng},{$endLat}";
		$coordsString = implode(';', $coordsParts);

		$url = "https://us1.locationiq.com/v1/directions/{$profile}/{$coordsString}?key=" . rawurlencode($apiKey) . "&overview=full&geometries=geojson&steps=true&annotations=false";

		$response = wp_safe_remote_get(esc_url_raw($url), [
			'timeout'    => 15,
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

		if ($statusCode !== 200 || !isset($data['code']) || $data['code'] !== 'Ok') {
			/* translators: %s: error code or HTTP status code returned by LocationIQ Directions */
			$errMsg = $data['message'] ?? sprintf(__('LocationIQ Directions returned error status: %s', 'gmap-embed'), $data['code'] ?? (string) $statusCode);
			wp_send_json_error(['message' => $errMsg]);
		}

		if (empty($data['routes'][0]['geometry']['coordinates'])) {
			wp_send_json_error(['message' => __('No route found for the given locations.', 'gmap-embed')]);
		}

		$routeData = $data['routes'][0];
		$rawCoords = $routeData['geometry']['coordinates']; // [[lng, lat], ...]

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
		$totalMeters = (float) ($routeData['distance'] ?? 0);
		$totalSeconds = (float) ($routeData['duration'] ?? 0);

		if ($unitSys === 'IMPERIAL') {
			$distVal = $totalMeters * 0.000621371;
			$distText = sprintf('%.2f mi', $distVal);
		} else {
			$distVal = $totalMeters / 1000;
			$distText = sprintf('%.2f km', $distVal);
		}

		$totalIntSeconds = (int) round($totalSeconds);
		$hours = (int) floor($totalIntSeconds / 3600);
		$mins = (int) round(($totalIntSeconds % 3600) / 60);
		if ($hours > 0) {
			/* translators: 1: number of hours, 2: number of minutes */
			$durText = sprintf(_n('%1$d hr %2$d min', '%1$d hrs %2$d mins', (int)$hours, 'gmap-embed'), $hours, $mins);
		} else {
			/* translators: %d: number of minutes */
			$durText = sprintf(_n('%d min', '%d mins', (int)$mins, 'gmap-embed'), max(1, $mins));
		}

		// Extract turn-by-turn steps
		$steps = [];
		if (!empty($routeData['legs'])) {
			foreach ($routeData['legs'] as $leg) {
				if (!empty($leg['steps'])) {
					foreach ($leg['steps'] as $s) {
						$mType = $s['maneuver']['type'] ?? '';
						$mMod = $s['maneuver']['modifier'] ?? '';
						$name = $s['name'] ?? '';
						$instruction = self::formatManeuverInstruction($mType, $mMod, $name);

						$sMeters = (float) ($s['distance'] ?? 0);
						$sSecs = (float) ($s['duration'] ?? 0);

						$sDistText = ($unitSys === 'IMPERIAL')
							? sprintf('%.1f mi', $sMeters * 0.000621371)
							: sprintf('%.1f km', $sMeters / 1000);

						$steps[] = [
							'instruction' => $instruction,
							'distance'    => ['text' => $sDistText, 'value' => $sMeters],
							'duration'    => ['text' => sprintf('%d s', round($sSecs)), 'value' => $sSecs],
							'location'    => [
								'lat' => (float) ($s['maneuver']['location'][1] ?? 0),
								'lng' => (float) ($s['maneuver']['location'][0] ?? 0),
							],
							'type'        => $mType,
							'modifier'    => $mMod,
						];
					}
				}
			}
		}

		$isTransit = ($mode === 'TRANSIT');
		$transitNotice = $isTransit ? __('Public transit timetable schedules (bus/train) are not available in LocationIQ routing. Displaying driving route estimation.', 'gmap-embed') : '';
		$externalTransitUrl = $isTransit ? sprintf('https://www.google.com/maps/dir/?api=1&origin=%f,%f&destination=%f,%f&travelmode=transit', $startLat, $startLng, $endLat, $endLng) : '';

		$normalizedRoute = [
			'provider'             => 'locationiq',
			'mode'                 => $mode,
			'mode_title'           => $modeTitle,
			'transit_notice'       => $transitNotice,
			'external_transit_url' => $externalTransitUrl,
			'coordinates'          => $normalizedCoords,
			'distance'             => [
				'text'  => $distText,
				'value' => $totalMeters,
			],
			'duration'             => [
				'text'  => $durText,
				'value' => $totalSeconds,
			],
			'bounds'               => [
				'southwest' => ['lat' => $minLat, 'lng' => $minLng],
				'northeast' => ['lat' => $maxLat, 'lng' => $maxLng],
			],
			'steps'                => $steps,
			'start_location'       => ['lat' => $startLat, 'lng' => $startLng],
			'end_location'         => ['lat' => $endLat, 'lng' => $endLng],
			'copyrights'           => 'Directions by LocationIQ / © OpenStreetMap contributors',
			'warnings'             => [],
		];

		// Save transient cache
		$ttlDays = absint($this->config->get('_wgm_route_cache_ttl', 7));
		if ($ttlDays > 0) {
			set_transient($cacheKey, $normalizedRoute, $ttlDays * DAY_IN_SECONDS);
		}

		wp_send_json_success([
			'source' => 'network',
			'route'  => $normalizedRoute,
		]);
	}

	/**
	 * Convert LocationIQ / OSRM maneuver type and modifier into a clean human instruction.
	 *
	 * @param string $type
	 * @param string $modifier
	 * @param string $name
	 * @return string
	 */
	protected static function formatManeuverInstruction(string $type, string $modifier, string $name): string
	{
		$onStreet = !empty($name) ? ' onto ' . esc_html($name) : '';

		switch ($type) {
			case 'depart':
				return 'Head ' . esc_html($modifier) . $onStreet;

			case 'arrive':
				return 'Arrive at destination';

			case 'turn':
				return 'Turn ' . esc_html(str_replace('_', ' ', $modifier)) . $onStreet;

			case 'roundabout':
			case 'rotary':
				return 'Enter roundabout and take exit' . $onStreet;

			case 'fork':
				return 'Take the fork ' . esc_html($modifier) . $onStreet;

			case 'merge':
				return 'Merge ' . esc_html($modifier) . $onStreet;

			case 'continue':
			case 'new name':
				return 'Continue' . $onStreet;

			default:
				$action = !empty($type) ? ucfirst(str_replace('_', ' ', $type)) : 'Proceed';
				return $action . ($modifier ? ' ' . esc_html($modifier) : '') . $onStreet;
		}
	}
}

