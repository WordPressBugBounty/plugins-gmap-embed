<?php

namespace WGMSRM\Engines\Leaflet;

use WGMSRM\Classes\Config;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class TileProvider
 *
 * Provides tile URL templates, attribution, and zoom levels for Leaflet map engines.
 * Supports OpenStreetMap Standard, Stadia Maps, MapTiler, and Custom Tile servers.
 *
 * @since 2.0.0
 */
class TileProvider
{
	const ENGINE_OPENFREEMAP = 'leaflet_openfreemap';
	const ENGINE_OSM         = 'leaflet_osm';
	const ENGINE_STADIA      = 'leaflet_stadia';
	const ENGINE_MAPTILER    = 'leaflet_maptiler';
	const ENGINE_LOCATIONIQ  = 'leaflet_locationiq';
	const ENGINE_CUSTOM      = 'custom_tile';

	/**
	 * Supported LocationIQ styles.
	 *
	 * @return array
	 */
	public static function getLocationIQStyles(): array
	{
		return [
			'streets' => __('LocationIQ Streets (Default)', 'gmap-embed'),
			'dark'    => __('LocationIQ Dark', 'gmap-embed'),
			'light'   => __('LocationIQ Light', 'gmap-embed'),
		];
	}

	/**
	 * Supported Stadia Maps styles.
	 *
	 * @return array
	 */
	public static function getStadiaStyles(): array
	{
		return [
			'alidade_smooth'      => __('Alidade Smooth (Default)', 'gmap-embed'),
			'alidade_smooth_dark' => __('Alidade Smooth Dark', 'gmap-embed'),
			'outdoors'            => __('Stadia Outdoors', 'gmap-embed'),
			'stamen_toner'        => __('Stamen Toner', 'gmap-embed'),
			'stamen_watercolor'   => __('Stamen Watercolor', 'gmap-embed'),
		];
	}

	/**
	 * Supported MapTiler styles.
	 *
	 * @return array
	 */
	public static function getMapTilerStyles(): array
	{
		return [
			'streets-v2' => __('Streets v2 (Default)', 'gmap-embed'),
			'satellite'  => __('Satellite Imagery', 'gmap-embed'),
			'hybrid'     => __('Hybrid (Satellite + Streets)', 'gmap-embed'),
			'basic-v2'   => __('Basic v2', 'gmap-embed'),
			'topo-v2'    => __('Topo v2 (Contour & Terrain)', 'gmap-embed'),
			'pastel'     => __('Pastel', 'gmap-embed'),
		];
	}

	/**
	 * Build Stadia tile URL template.
	 *
	 * @param string $style
	 * @param string $apiKey
	 * @return string
	 */
	public static function getStadiaTileUrl(string $style = 'alidade_smooth', string $apiKey = ''): string
	{
		$allowedStyles = array_keys(self::getStadiaStyles());
		if (!in_array($style, $allowedStyles, true)) {
			$style = 'alidade_smooth';
		}
		$baseUrl = "https://tiles.stadiamaps.com/tiles/{$style}/{z}/{x}/{y}{r}.png";
		if (!empty($apiKey)) {
			$baseUrl .= '?api_key=' . rawurlencode($apiKey);
		}
		return $baseUrl;
	}

	/**
	 * Build MapTiler tile URL template.
	 *
	 * @param string $style
	 * @param string $apiKey
	 * @return string
	 */
	public static function getMapTilerTileUrl(string $style = 'streets-v2', string $apiKey = ''): string
	{
		$allowedStyles = array_keys(self::getMapTilerStyles());
		if (!in_array($style, $allowedStyles, true)) {
			$style = 'streets-v2';
		}
		$baseUrl = "https://api.maptiler.com/maps/{$style}/{z}/{x}/{y}{r}.png";
		if (!empty($apiKey)) {
			$baseUrl .= '?key=' . rawurlencode($apiKey);
		}
		return $baseUrl;
	}

	/**
	 * Build LocationIQ tile URL template.
	 *
	 * @param string $style
	 * @param string $apiKey
	 * @param bool $retina
	 * @return string
	 */
	public static function getLocationIQTileUrl(string $style = 'streets', string $apiKey = '', bool $retina = false): string
	{
		$allowedStyles = array_keys(self::getLocationIQStyles());
		if (!in_array($style, $allowedStyles, true)) {
			$style = 'streets';
		}
		$retinaSuffix = $retina ? '@2x' : '';
		$baseUrl = "https://{s}-tiles.locationiq.com/v3/{$style}/r/{z}/{x}/{y}{$retinaSuffix}.png";
		if (!empty($apiKey)) {
			$baseUrl .= '?key=' . rawurlencode($apiKey);
		}
		return $baseUrl;
	}

	/**
	 * Get tile URL template for the given engine ID.
	 *
	 * @param string $engineId
	 * @param Config $config
	 * @param string|null $styleOverride Optional per-map style override
	 * @return string
	 */
	public static function getTileUrl(string $engineId, Config $config, ?string $styleOverride = null): string
	{
		switch ($engineId) {
			case self::ENGINE_OPENFREEMAP:
			case self::ENGINE_OSM:
				// Official OpenStreetMap Standard raster tiles - 100% Free, Zero API Key, Zero Watermarks
				// Direct domain avoids multi-subdomain DNS resolution issues (ERR_NAME_NOT_RESOLVED)
				return 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

			case self::ENGINE_STADIA:
				$apiKey = (string) $config->get('_wgm_stadia_api_key', '');
				$style  = $styleOverride ?: (string) $config->get('_wgm_stadia_style', 'alidade_smooth');
				return self::getStadiaTileUrl($style, $apiKey);

			case self::ENGINE_MAPTILER:
				$apiKey = (string) $config->get('_wgm_maptiler_api_key', '');
				$style  = $styleOverride ?: (string) $config->get('_wgm_maptiler_style', 'streets-v2');
				return self::getMapTilerTileUrl($style, $apiKey);

			case self::ENGINE_LOCATIONIQ:
				$apiKey = (string) $config->get('_wgm_locationiq_api_key', '');
				$style  = $styleOverride ?: (string) $config->get('_wgm_locationiq_style', 'streets');
				return self::getLocationIQTileUrl($style, $apiKey);

			case self::ENGINE_CUSTOM:
				$customUrl = (string) $config->get('_wgm_custom_tile_url', '');
				if (!empty($customUrl)) {
					return Config::sanitizeCustomTileUrl($customUrl);
				}
				// Fallback to OpenStreetMap Standard if custom URL is empty
				return 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

			default:
				return 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
		}
	}

	/**
	 * Get attribution HTML for the given engine ID.
	 *
	 * @param string $engineId
	 * @param Config $config
	 * @return string
	 */
	public static function getAttribution(string $engineId, Config $config): string
	{
		switch ($engineId) {
			case self::ENGINE_OPENFREEMAP:
			case self::ENGINE_OSM:
				return '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

			case self::ENGINE_STADIA:
				return '&copy; <a href="https://stadiamaps.com/" target="_blank" rel="noopener">Stadia Maps</a>, &copy; <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

			case self::ENGINE_MAPTILER:
				return '<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener">&copy; MapTiler</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">&copy; OpenStreetMap</a> contributors';

			case self::ENGINE_LOCATIONIQ:
				return '&copy; <a href="https://locationiq.com/?ref=gmap-embed" target="_blank" rel="noopener">LocationIQ</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

			case self::ENGINE_CUSTOM:
				$customAttr = (string) $config->get('_wgm_custom_tile_attribution', '');
				if (!empty($customAttr)) {
					return wp_kses_post($customAttr);
				}
				$customUrl = (string) $config->get('_wgm_custom_tile_url', '');
				if (stripos($customUrl, 'terrestris') !== false) {
					return '&copy; <a href="https://www.terrestris.de" target="_blank" rel="noopener">terrestris</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
				}
				return '&copy; Custom Tile Server';

			default:
				return '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
		}
	}

	/**
	 * Get subdomains array for the tile server.
	 *
	 * @param string $engineId
	 * @return array
	 */
	public static function getSubdomains(string $engineId): array
	{
		switch ($engineId) {
			case self::ENGINE_LOCATIONIQ:
				return ['a', 'b', 'c'];

			case self::ENGINE_OPENFREEMAP:
			case self::ENGINE_OSM:
			case self::ENGINE_STADIA:
			case self::ENGINE_MAPTILER:
			default:
				return [];
		}
	}

	/**
	 * Get maximum zoom level supported by the tile provider.
	 *
	 * @param string $engineId
	 * @return int
	 */
	public static function getMaxZoom(string $engineId): int
	{
		switch ($engineId) {
			case self::ENGINE_MAPTILER:
				return 22;

			case self::ENGINE_STADIA:
				return 20;

			case self::ENGINE_OPENFREEMAP:
			case self::ENGINE_OSM:
			case self::ENGINE_LOCATIONIQ:
				return 19;

			case self::ENGINE_CUSTOM:
			default:
				return 18;
		}
	}

	/**
	 * Detect if a URL points to an OGC WMS service.
	 *
	 * @param string $url
	 * @return bool
	 */
	public static function isWms(string $url): bool
	{
		if (empty($url)) {
			return false;
		}

		// If it has XYZ tile placeholders, it is definitely a tile template, not WMS
		if (strpos($url, '{z}') !== false || strpos($url, '{x}') !== false) {
			return false;
		}

		$lower = strtolower($url);
		return (
			strpos($lower, 'service=wms') !== false ||
			strpos($lower, 'service?') !== false ||
			strpos($lower, 'wms') !== false ||
			strpos($lower, 'geoserver') !== false ||
			strpos($lower, 'mapserver') !== false ||
			strpos($lower, 'terrestris') !== false
		);
	}
}
