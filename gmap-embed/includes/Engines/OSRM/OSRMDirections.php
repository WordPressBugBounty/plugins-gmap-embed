<?php

namespace WGMSRM\Engines\OSRM;

use WGMSRM\Classes\Config;
use WGMSRM\Engines\Contracts\DirectionsInterface;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class OSRMDirections
 *
 * Implements Open Source Routing Machine (OSRM) provider with server-side proxy and transient cache.
 *
 * @since 2.0.0
 */
class OSRMDirections implements DirectionsInterface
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
		return 'osrm';
	}

	/**
	 * Display name.
	 *
	 * @return string
	 */
	public function getName(): string
	{
		return __('OSRM (Open Source Routing Machine - Free)', 'gmap-embed');
	}

	/**
	 * Register client scripts.
	 *
	 * @return void
	 */
	public function registerAssets(): void
	{
		wp_register_script(
			'wgm-engine-osrm-directions',
			WGM_PLUGIN_URL . 'public/assets/js/engines/osrm/osrm-directions.js',
			['wgm-engine-factory', 'jquery'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/osrm/osrm-directions.js'),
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
		wp_enqueue_script('wgm-engine-osrm-directions');
		wp_localize_script('wgm-engine-osrm-directions', 'wgm_osrm_data', [
			'ajax_url'  => admin_url('admin-ajax.php'),
			'nonce'     => wp_create_nonce('wgm_osrm_directions_nonce'),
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
			'endpoint'  => (string) $this->config->get('_wgm_osrm_endpoint', 'https://router.project-osrm.org'),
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
		add_action('wp_ajax_wgm_osrm_directions', [$this, 'ajaxDirections']);
		add_action('wp_ajax_nopriv_wgm_osrm_directions', [$this, 'ajaxDirections']);
	}

	/**
	 * AJAX Endpoint for OSRM directions.
	 *
	 * @return void
	 */
	public function ajaxDirections(): void
	{
		if (!check_ajax_referer('wgm_osrm_directions_nonce', 'nonce', false) && !check_ajax_referer('wgm_ajax_req', 'nonce', false)) {
			wp_send_json_error(['message' => __('Security check failed (invalid nonce).', 'gmap-embed')], 403);
		}

		$startLat = isset($_POST['start_lat']) ? floatval($_POST['start_lat']) : null;
		$startLng = isset($_POST['start_lng']) ? floatval($_POST['start_lng']) : null;
		$endLat   = isset($_POST['end_lat']) ? floatval($_POST['end_lat']) : null;
		$endLng   = isset($_POST['end_lng']) ? floatval($_POST['end_lng']) : null;
		$rawMode  = isset($_POST['travel_mode']) ? sanitize_text_field(wp_unslash($_POST['travel_mode'])) : 'DRIVING';
		$unitSys  = isset($_POST['unit_system']) ? sanitize_text_field(wp_unslash($_POST['unit_system'])) : 'METRIC';

		// Avoidance parameters
		$avoidTolls    = !empty($_POST['avoid_tolls']) && ($_POST['avoid_tolls'] === 'true' || $_POST['avoid_tolls'] === '1');
		$avoidHighways = !empty($_POST['avoid_highways']) && ($_POST['avoid_highways'] === 'true' || $_POST['avoid_highways'] === '1');
		$avoidFerries  = !empty($_POST['avoid_ferries']) && ($_POST['avoid_ferries'] === 'true' || $_POST['avoid_ferries'] === '1');
		$hasAvoidance  = ($avoidTolls || $avoidHighways || $avoidFerries);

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
			'DRIVING'   => __('Driving Route (OSRM)', 'gmap-embed'),
			'WALKING'   => __('Walking Route (OSRM)', 'gmap-embed'),
			'BICYCLING' => __('Cycling Route (OSRM)', 'gmap-embed'),
			'TRANSIT'   => __('Transit Route (OSRM)', 'gmap-embed'),
		];
		$modeTitle = $modeTitles[$mode];

		$waypoints = [];
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Array elements are individually cast via floatval() below.
		$rawWaypoints = !empty($_POST['waypoints']) && is_array($_POST['waypoints']) ? wp_unslash($_POST['waypoints']) : [];
		foreach ($rawWaypoints as $wp) {
			if (isset($wp['lat'], $wp['lng'])) {
				$waypoints[] = [floatval($wp['lat']), floatval($wp['lng'])];
			}
		}

		// Generate partitioned cache key per travel mode and avoidance preferences
		$avoidKey = ($avoidTolls ? 'toll|' : '') . ($avoidHighways ? 'hwy|' : '') . ($avoidFerries ? 'ferry|' : '');
		$cachePayload = "osrm_v3|{$mode}|{$avoidKey}|{$startLat},{$startLng}|" . wp_json_encode($waypoints) . "|{$endLat},{$endLng}|{$unitSys}";
		$cacheKey = 'wgm_osrm_v3_' . md5($cachePayload);

		$cached = get_transient($cacheKey);
		if ($cached !== false && is_array($cached)) {
			wp_send_json_success([
				'source' => 'server_cache',
				'route'  => $cached,
			]);
		}

		$customEndpoint = (string) $this->config->get('_wgm_osrm_endpoint', '');
		$customEndpoint = trim($customEndpoint);

		// Build coordinates string: lon1,lat1;lon2,lat2;...
		$coordsParts = ["{$startLng},{$startLat}"];
		foreach ($waypoints as $wp) {
			$coordsParts[] = "{$wp[1]},{$wp[0]}";
		}
		$coordsParts[] = "{$endLng},{$endLat}";
		$coordsString = implode(';', $coordsParts);

		$isUsingCustom = (!empty($customEndpoint) && strpos($customEndpoint, 'router.project-osrm.org') === false && strpos($customEndpoint, 'routing.openstreetmap.de') === false);

		// Base query arguments: request alternatives when avoidances are active to enable candidate scoring
		$queryArgs = 'overview=full&geometries=geojson&steps=true';
		if ($hasAvoidance) {
			$queryArgs .= '&alternatives=3';
		}

		if ($isUsingCustom) {
			$customEndpoint = rtrim($customEndpoint, '/');
			$osrmProfile = ($mode === 'WALKING') ? 'foot' : (($mode === 'BICYCLING') ? 'bike' : 'driving');
			
			// If custom endpoint is used with avoidances, try appending native exclude parameter
			$excludeList = [];
			if ($avoidTolls) $excludeList[] = 'toll';
			if ($avoidHighways) $excludeList[] = 'motorway';
			if ($avoidFerries) $excludeList[] = 'ferry';
			$excludeParam = !empty($excludeList) ? ('&exclude=' . implode(',', $excludeList)) : '';

			if (strpos($customEndpoint, '{profile}') !== false) {
				$primaryUrl = str_replace('{profile}', $osrmProfile, $customEndpoint) . "/{$coordsString}?{$queryArgs}{$excludeParam}";
			} else {
				$primaryUrl = "{$customEndpoint}/route/v1/{$osrmProfile}/{$coordsString}?{$queryArgs}{$excludeParam}";
			}
			$fallbackUrl = null;
		} else {
			// Multi-modal OpenStreetMap Germany cluster with dedicated engines per profile
			if ($mode === 'WALKING') {
				$primaryUrl = "https://routing.openstreetmap.de/routed-foot/route/v1/driving/{$coordsString}?{$queryArgs}";
			} elseif ($mode === 'BICYCLING') {
				$primaryUrl = "https://routing.openstreetmap.de/routed-bike/route/v1/driving/{$coordsString}?{$queryArgs}";
			} else {
				$primaryUrl = "https://routing.openstreetmap.de/routed-car/route/v1/driving/{$coordsString}?{$queryArgs}";
			}
			// Secondary fallback to project-osrm.org demo endpoint
			$fallbackUrl = "https://router.project-osrm.org/route/v1/driving/{$coordsString}?{$queryArgs}";
		}

		$response = wp_safe_remote_get(esc_url_raw($primaryUrl), [
			'timeout'    => 15,
			'user-agent' => 'WordPress-GMapEmbed/' . WGM_PLUGIN_VERSION . ' (' . esc_url(home_url()) . ')',
			'headers'    => [
				'Accept' => 'application/json',
			],
		]);

		$usedFallback = false;
		// If custom endpoint returned 400 with exclude, retry without exclude
		if ($isUsingCustom && !empty($excludeParam) && !is_wp_error($response) && wp_remote_retrieve_response_code($response) === 400) {
			$primaryUrlNoExclude = str_replace($excludeParam, '', $primaryUrl);
			$response = wp_safe_remote_get(esc_url_raw($primaryUrlNoExclude), [
				'timeout'    => 15,
				'user-agent' => 'WordPress-GMapEmbed/' . WGM_PLUGIN_VERSION . ' (' . esc_url(home_url()) . ')',
				'headers'    => [
					'Accept' => 'application/json',
				],
			]);
		}

		if (is_wp_error($response) || wp_remote_retrieve_response_code($response) !== 200) {
			if ($fallbackUrl) {
				$response = wp_safe_remote_get(esc_url_raw($fallbackUrl), [
					'timeout'    => 15,
					'user-agent' => 'WordPress-GMapEmbed/' . WGM_PLUGIN_VERSION . ' (' . esc_url(home_url()) . ')',
					'headers'    => [
						'Accept' => 'application/json',
					],
				]);
				$usedFallback = true;
			}
		}

		if (is_wp_error($response)) {
			wp_send_json_error(['message' => $response->get_error_message()]);
		}

		$statusCode = wp_remote_retrieve_response_code($response);
		$body = wp_remote_retrieve_body($response);
		$data = json_decode($body, true);

		if ($statusCode !== 200 || !isset($data['code']) || $data['code'] !== 'Ok') {
			/* translators: %s: error code or HTTP status code returned by OSRM */
			$errMsg = $data['message'] ?? sprintf(__('OSRM returned error status: %s', 'gmap-embed'), $data['code'] ?? (string) $statusCode);
			wp_send_json_error(['message' => $errMsg]);
		}

		if (empty($data['routes'][0]['geometry']['coordinates'])) {
			wp_send_json_error(['message' => __('No route found for the given locations.', 'gmap-embed')]);
		}

		// Multi-candidate avoidance scoring
		$bestRoute = $data['routes'][0];
		if ($hasAvoidance && !empty($data['routes']) && count($data['routes']) > 1) {
			$bestScore = INF;
			foreach ($data['routes'] as $candidate) {
				$penalty = 0;
				if (!empty($candidate['legs']) && is_array($candidate['legs'])) {
					foreach ($candidate['legs'] as $leg) {
						if (!empty($leg['steps']) && is_array($leg['steps'])) {
							foreach ($leg['steps'] as $st) {
								$stDist = (float) ($st['distance'] ?? 0);
								$stName = strtolower($st['name'] ?? '');
								$stRef  = strtolower($st['ref'] ?? '');
								$stMode = strtolower($st['mode'] ?? '');

								if ($avoidHighways) {
									$isHwy = preg_match('/\b(motorway|highway|freeway|autobahn|expressway|autoroute|autostrada|turnpike)\b/i', $stName)
										|| preg_match('/^(m\d+|a\d+|i-\d+|us-\d+)/i', $stRef);
									if ($isHwy) {
										$penalty += $stDist * 15; // 15x penalty for highways
									}
								}

								if ($avoidTolls) {
									$isToll = preg_match('/\b(toll|peaje|maut|tollway|turnpike)\b/i', $stName);
									if ($isToll) {
										$penalty += $stDist * 15; // 15x penalty for tolls
									}
								}

								if ($avoidFerries) {
									$isFerry = ($stMode === 'ferry' || ($st['maneuver']['type'] ?? '') === 'ferry' || stripos($stName, 'ferry') !== false);
									if ($isFerry) {
										$penalty += 50000; // 50km penalty per ferry
									}
								}
							}
						}
					}
				}

				$totalScore = $penalty + (float) ($candidate['distance'] ?? 0);
				if ($totalScore < $bestScore) {
					$bestScore = $totalScore;
					$bestRoute = $candidate;
				}
			}
		}

		$route = $bestRoute;
		$rawCoords = $route['geometry']['coordinates']; // [[lng, lat], ...]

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

		$totalMeters = (float) ($route['distance'] ?? 0);
		$totalSeconds = (float) ($route['duration'] ?? 0);

		// Normalize duration when fallback car engine was used for walking or cycling
		if ($usedFallback) {
			if ($mode === 'WALKING') {
				// ~4.5 km/h walking speed = 1.25 m/s
				$totalSeconds = max(60, round($totalMeters / 1.25));
			} elseif ($mode === 'BICYCLING') {
				// ~15 km/h cycling speed = 4.17 m/s
				$totalSeconds = max(60, round($totalMeters / 4.17));
			}
		}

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

		// Normalize turn-by-turn steps across all legs
		$normalizedSteps = [];
		if (!empty($route['legs']) && is_array($route['legs'])) {
			foreach ($route['legs'] as $leg) {
				if (!empty($leg['steps']) && is_array($leg['steps'])) {
					foreach ($leg['steps'] as $st) {
						$stepMeters = (float) ($st['distance'] ?? 0);
						$stepSeconds = (float) ($st['duration'] ?? 0);
						if ($usedFallback) {
							if ($mode === 'WALKING') {
								$stepSeconds = max(30, round($stepMeters / 1.25));
							} elseif ($mode === 'BICYCLING') {
								$stepSeconds = max(15, round($stepMeters / 4.17));
							}
						}

						if ($unitSys === 'IMPERIAL') {
							$sDistText = sprintf('%.2f mi', $stepMeters * 0.000621371);
						} else {
							$sDistText = $stepMeters >= 1000 ? sprintf('%.2f km', $stepMeters / 1000) : sprintf('%d m', round($stepMeters));
						}

						$maneuver = $st['maneuver'] ?? [];
						$type = $maneuver['type'] ?? 'turn';
						$modifier = $maneuver['modifier'] ?? '';
						$street = $st['name'] ?? '';

						// Humanize instruction
						$instruction = '';
						$defaultRoad = __('the road', 'gmap-embed');
						if ($type === 'depart') {
							/* translators: %s: street or road name */
							$instruction = sprintf(__('Depart on %s', 'gmap-embed'), $street ?: $defaultRoad);
						} elseif ($type === 'arrive') {
							$instruction = __('Arrive at destination', 'gmap-embed');
						} elseif ($type === 'roundabout') {
							/* translators: %s: street or road name exiting the roundabout */
							$instruction = sprintf(__('Take roundabout onto %s', 'gmap-embed'), $street ?: $defaultRoad);
						} else {
							$directionWord = $modifier ? str_replace('_', ' ', $modifier) : __('forward', 'gmap-embed');
							/* translators: 1: turn direction modifier, 2: street or road name */
							$instruction = sprintf(__('Turn %1$s onto %2$s', 'gmap-embed'), $directionWord, $street ?: $defaultRoad);
						}

						$normalizedSteps[] = [
							'instruction' => sanitize_text_field($instruction),
							'distance'    => $sDistText,
							'duration'    => sprintf('%d min', max(1, round($stepSeconds / 60))),
							'type'        => sanitize_text_field($type),
							'name'        => sanitize_text_field($street),
						];
					}
				}
			}
		}

		$isTransit = ($mode === 'TRANSIT');
		$transitNotice = $isTransit ? __('Public transit timetable schedules (bus/train) are not available in OpenStreetMap routing. Displaying estimated driving route.', 'gmap-embed') : '';
		$externalTransitUrl = $isTransit ? sprintf('https://www.google.com/maps/dir/?api=1&origin=%f,%f&destination=%f,%f&travelmode=transit', $startLat, $startLng, $endLat, $endLng) : '';

		$avoidApplied = [];
		if ($avoidTolls) $avoidApplied[] = __('Avoid Tolls', 'gmap-embed');
		if ($avoidHighways) $avoidApplied[] = __('Avoid Highways', 'gmap-embed');
		if ($avoidFerries) $avoidApplied[] = __('Avoid Ferries', 'gmap-embed');

		$avoidNotice = !empty($avoidApplied)
			/* translators: %s: comma-separated list of active route avoidance options */
			? sprintf(__('Route preference applied: %s', 'gmap-embed'), implode(', ', $avoidApplied))
			: '';

		$normalizedRoute = [
			'mode'                 => $mode,
			'mode_title'           => $modeTitle,
			'transit_notice'       => $transitNotice,
			'external_transit_url' => $externalTransitUrl,
			'avoid_notice'         => $avoidNotice,
			'avoid_tolls'          => $avoidTolls,
			'avoid_highways'       => $avoidHighways,
			'avoid_ferries'        => $avoidFerries,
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

		$ttlDays = absint($this->config->get('_wgm_route_cache_ttl', 7));
		set_transient($cacheKey, $normalizedRoute, $ttlDays * DAY_IN_SECONDS);

		wp_send_json_success([
			'source' => 'network',
			'route'  => $normalizedRoute,
		]);
	}
}

