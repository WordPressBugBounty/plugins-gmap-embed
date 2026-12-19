<?php

namespace WGMSRM\Engines\Azure;

use WGMSRM\Classes\Config;
use WGMSRM\Engines\Contracts\DirectionsInterface;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class AzureDirections
 *
 * Implements Microsoft Azure Maps Route Directions API provider with server-side proxy
 * and transient caching.
 *
 * @since 2.0.0
 */
class AzureDirections implements DirectionsInterface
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
		return __('Microsoft Azure Maps (Enterprise Turn-by-Turn Directions)', 'gmap-embed');
	}

	/**
	 * Register client scripts.
	 *
	 * @return void
	 */
	public function registerAssets(): void
	{
		wp_register_script(
			'wgm-engine-azure-directions',
			WGM_PLUGIN_URL . 'public/assets/js/engines/azure/azure-directions.js',
			['wgm-engine-factory', 'jquery'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/azure/azure-directions.js'),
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
		wp_enqueue_script('wgm-engine-azure-directions');
		wp_localize_script('wgm-engine-azure-directions', 'wgm_azure_directions_data', [
			'ajax_url'  => admin_url('admin-ajax.php'),
			'nonce'     => wp_create_nonce('wgm_azure_directions_nonce'),
			'cache_ttl' => absint($this->config->get('_wgm_route_cache_ttl', 86400)),
		]);
	}

	/**
	 * Get client-side configuration for routing.
	 *
	 * @return array
	 */
	public function getLocalizedConfig(): array
	{
		return [
			'id'        => $this->getId(),
			'name'      => $this->getName(),
			'cache_ttl' => absint($this->config->get('_wgm_route_cache_ttl', 86400)),
		];
	}

	/**
	 * Register AJAX hooks.
	 *
	 * @return void
	 */
	protected function registerAjaxHooks(): void
	{
		add_action('wp_ajax_wgm_azure_directions', [$this, 'ajaxDirections']);
		add_action('wp_ajax_nopriv_wgm_azure_directions', [$this, 'ajaxDirections']);
	}

	/**
	 * AJAX endpoint for Azure Route Directions.
	 *
	 * @return void
	 */
	public function ajaxDirections(): void
	{
		if (!check_ajax_referer('wgm_azure_directions_nonce', 'nonce', false) && !check_ajax_referer('wgm_ajax_req', 'nonce', false)) {
			wp_send_json_error(['message' => __('Security check failed (invalid nonce).', 'gmap-embed')], 403);
		}

		$startLat = isset($_POST['start_lat']) ? floatval($_POST['start_lat']) : 0.0;
		$startLng = isset($_POST['start_lng']) ? floatval($_POST['start_lng']) : 0.0;
		$endLat   = isset($_POST['end_lat'])   ? floatval($_POST['end_lat'])   : 0.0;
		$endLng   = isset($_POST['end_lng'])   ? floatval($_POST['end_lng'])   : 0.0;

		if (($startLat === 0.0 && $startLng === 0.0) || ($endLat === 0.0 && $endLng === 0.0)) {
			wp_send_json_error(['message' => __('Invalid origin or destination coordinates.', 'gmap-embed')]);
		}

		$mode = isset($_POST['travel_mode']) ? strtoupper(sanitize_text_field(wp_unslash($_POST['travel_mode']))) : 'DRIVING';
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
			'DRIVING'   => __('Driving Route (Azure Maps)', 'gmap-embed'),
			'WALKING'   => __('Walking Route (Azure Maps)', 'gmap-embed'),
			'BICYCLING' => __('Cycling Route (Azure Maps)', 'gmap-embed'),
			'TRANSIT'   => __('Transit Route (Azure Maps)', 'gmap-embed'),
		];
		$modeTitle = $modeTitles[$mode] ?? __('Route Summary (Azure Maps)', 'gmap-embed');

		$travelModeMap = [
			'DRIVING'   => 'car',
			'WALKING'   => 'pedestrian',
			'BICYCLING' => 'bicycle',
			'TRANSIT'   => 'bus',
		];
		$azureTravelMode = $travelModeMap[$mode] ?? 'car';

		$unitSys = (string) $this->config->get('_wgm_distance_unit', 'METRIC');

		$waypoints = [];
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Array elements are individually cast via floatval() below.
		$rawWaypoints = !empty($_POST['waypoints']) && is_array($_POST['waypoints']) ? wp_unslash($_POST['waypoints']) : [];
		foreach ($rawWaypoints as $wp) {
			if (isset($wp['lat'], $wp['lng'])) {
				$waypoints[] = [floatval($wp['lat']), floatval($wp['lng'])];
			}
		}

		$coordsParts = [sprintf('%.6f,%.6f', $startLat, $startLng)];
		foreach ($waypoints as $wp) {
			$coordsParts[] = sprintf('%.6f,%.6f', $wp[0], $wp[1]);
		}
		$coordsParts[] = sprintf('%.6f,%.6f', $endLat, $endLng);
		$queryCoords = implode(':', $coordsParts);

		// Check transient cache
		$cacheKey = 'wgm_az_r_' . md5(sprintf('%.5f_%.5f_%s_%.5f_%.5f_%s_%s', $startLat, $startLng, wp_json_encode($waypoints), $endLat, $endLng, $azureTravelMode, $unitSys));
		$cached = get_transient($cacheKey);
		if ($cached !== false && is_array($cached)) {
			wp_send_json_success([
				'source' => 'server_cache',
				'route'  => $cached,
			]);
		}

		$subKey = (string) $this->config->get('_wgm_azure_subscription_key', '');
		if (empty($subKey)) {
			wp_send_json_error(['message' => __('Azure Maps Subscription Key is missing. Please configure it in Easy Map Builder Advanced Settings.', 'gmap-embed')]);
		}

		$url = add_query_arg([
			'api-version'      => '1.0',
			'subscription-key' => rawurlencode($subKey),
			'query'            => $queryCoords,
			'travelMode'       => $azureTravelMode,
			'instructionsType' => 'text',
		], 'https://atlas.microsoft.com/route/directions/json');

		$response = wp_safe_remote_get(esc_url_raw($url), [
			'timeout'    => 12,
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

		if ($statusCode !== 200 || empty($data['routes'][0])) {
			/* translators: %d: HTTP status code returned by Azure Maps API */
			$errMsg = $data['error']['message'] ?? sprintf(__('Azure Maps Directions returned HTTP %d', 'gmap-embed'), $statusCode);
			wp_send_json_error(['message' => $errMsg]);
		}

		$route = $data['routes'][0];
		if (empty($route['legs'][0]['points'])) {
			wp_send_json_error(['message' => __('No route points found for the given locations.', 'gmap-embed')]);
		}

		// Extract coordinates [[lat, lng], ...]
		$normalizedCoords = [];
		$minLat = 90.0;
		$maxLat = -90.0;
		$minLng = 180.0;
		$maxLng = -180.0;

		foreach ($route['legs'] as $leg) {
			if (!empty($leg['points'])) {
				foreach ($leg['points'] as $pt) {
					$lat = (float) $pt['latitude'];
					$lng = (float) $pt['longitude'];
					$normalizedCoords[] = [$lat, $lng];

					if ($lat < $minLat) $minLat = $lat;
					if ($lat > $maxLat) $maxLat = $lat;
					if ($lng < $minLng) $minLng = $lng;
					if ($lng > $maxLng) $maxLng = $lng;
				}
			}
		}

		// Distance and duration
		$totalMeters = (float) ($route['summary']['lengthInMeters'] ?? 0);
		$totalSeconds = (float) ($route['summary']['travelTimeInSeconds'] ?? 0);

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

		// Extract turn-by-turn guidance instructions
		$steps = [];
		if (!empty($route['guidance']['instructions'])) {
			foreach ($route['guidance']['instructions'] as $instruction) {
				$stepMeters = (float) ($instruction['routeOffsetInMeters'] ?? 0);
				$stepSeconds = (float) ($instruction['travelTimeInSeconds'] ?? 0);

				if ($unitSys === 'IMPERIAL') {
					$stepDistText = sprintf('%.2f mi', $stepMeters * 0.000621371);
				} else {
					$stepDistText = ($stepMeters < 1000) ? sprintf('%d m', round($stepMeters)) : sprintf('%.2f km', $stepMeters / 1000);
				}

				$stepMins = round($stepSeconds / 60);
				$stepDurText = $stepMins > 0 ? sprintf('%d min', $stepMins) : '< 1 min';

				$pt = $instruction['point'] ?? [];
				$stepLat = (float) ($pt['latitude'] ?? 0.0);
				$stepLng = (float) ($pt['longitude'] ?? 0.0);

				$steps[] = [
					'instruction' => wp_strip_all_tags($instruction['message'] ?? ''),
					'distance'    => [
						'value' => $stepMeters,
						'text'  => $stepDistText,
					],
					'duration'    => [
						'value' => $stepSeconds,
						'text'  => $stepDurText,
					],
					'location'    => [
						'lat' => $stepLat,
						'lng' => $stepLng,
					],
				];
			}
		}

		$normalizedRoute = [
			'mode'        => $mode,
			'mode_title'  => $modeTitle,
			'coordinates' => $normalizedCoords,
			'distance'    => [
				'value' => $totalMeters,
				'text'  => $distText,
			],
			'duration'    => [
				'value' => $totalSeconds,
				'text'  => $durText,
			],
			'bounds'      => [
				'minLat' => $minLat,
				'maxLat' => $maxLat,
				'minLng' => $minLng,
				'maxLng' => $maxLng,
			],
			'steps'       => $steps,
		];

		$cacheTtl = absint($this->config->get('_wgm_route_cache_ttl', DAY_IN_SECONDS));
		set_transient($cacheKey, $normalizedRoute, $cacheTtl);

		wp_send_json_success([
			'source' => 'azure_live',
			'route'  => $normalizedRoute,
		]);
	}
}

