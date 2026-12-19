<?php

namespace WGMSRM\Engines\Leaflet;

use WGMSRM\Classes\Config;
use WGMSRM\Engines\AbstractEngine;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class LeafletEngine
 *
 * Implements Leaflet map rendering engine for OpenFreeMap, OpenStreetMap, and Custom Tiles.
 *
 * @since 2.0.0
 */
class LeafletEngine extends AbstractEngine
{
	/**
	 * Engine Identifier.
	 *
	 * @var string
	 */
	protected $id;

	/**
	 * Optional per-map style override.
	 *
	 * @var string|null
	 */
	protected $styleOverride = null;

	/**
	 * Constructor.
	 *
	 * @param Config $config
	 * @param string $id Engine identifier ('leaflet_openfreemap', 'leaflet_osm', 'leaflet_stadia', 'leaflet_maptiler', 'custom_tile').
	 */
	public function __construct(Config $config, string $id = 'leaflet_openfreemap')
	{
		parent::__construct($config);
		$this->id = $id;
	}

	/**
	 * Set optional style override for this engine instance.
	 *
	 * @param string|null $style
	 * @return self
	 */
	public function setStyleOverride(?string $style): self
	{
		$this->styleOverride = $style;
		return $this;
	}

	/**
	 * Unique identifier.
	 *
	 * @return string
	 */
	public function getId(): string
	{
		return $this->id;
	}

	/**
	 * Human-readable display name.
	 *
	 * @return string
	 */
	public function getName(): string
	{
		switch ($this->id) {
			case 'leaflet_osm':
			case 'leaflet_openfreemap':
				return __('OpenStreetMap / Leaflet (Free, No API Key)', 'gmap-embed');

			case 'leaflet_stadia':
				return __('Stadia Maps (Leaflet)', 'gmap-embed');

			case 'leaflet_maptiler':
				return __('MapTiler (Leaflet)', 'gmap-embed');

			case 'leaflet_locationiq':
				return __('LocationIQ (Leaflet)', 'gmap-embed');

			case 'custom_tile':
				return __('Custom Tile Server (Leaflet)', 'gmap-embed');

			default:
				return __('OpenStreetMap / Leaflet (Free, No API Key)', 'gmap-embed');
		}
	}

	/**
	 * Register Leaflet core CSS, JS, and map adapter script.
	 *
	 * @return void
	 */
	public function registerAssets(): void
	{
		// Leaflet Core CSS
		wp_register_style(
			'wgm-leaflet-css',
			WGM_PLUGIN_URL . 'admin/assets/third-party/leaflet/leaflet.min.css',
			[],
			'1.9.4'
		);

		// Leaflet Core JS
		wp_register_script(
			'wgm-leaflet-js',
			WGM_PLUGIN_URL . 'admin/assets/third-party/leaflet/leaflet.min.js',
			[],
			'1.9.4',
			true
		);

		// Leaflet Map Adapter
		wp_register_script(
			'wgm-engine-leaflet-map',
			WGM_PLUGIN_URL . 'public/assets/js/engines/leaflet/leaflet-map.js',
			['wgm-leaflet-js', 'wgm-engine-interface', 'wgm-engine-factory'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/leaflet/leaflet-map.js'),
			true
		);
	}

	/**
	 * Enqueue assets when this engine is active.
	 *
	 * @param string $context Context ('frontend' or 'admin').
	 * @return void
	 */
	public function enqueueAssets(string $context = 'frontend'): void
	{
		wp_enqueue_style('wgm-leaflet-css');
		wp_enqueue_script('wgm-leaflet-js');
		wp_enqueue_script('wgm-engine-interface');
		wp_enqueue_script('wgm-engine-factory');
		wp_enqueue_script('wgm-engine-leaflet-map');

		// If fallback is enabled, also register Google Maps API script so it can be invoked dynamically
		if ($this->config->get('_wgm_enable_engine_fallback', 'N') === 'Y') {
			$apiKey = (string) $this->config->get('wpgmap_api_key', '');
			if (!empty($apiKey)) {
				wp_enqueue_script('wp-gmap-api');
				wp_enqueue_script('wgm-engine-google-map');
			}
		}
	}

	/**
	 * Get localized configuration for the client.
	 *
	 * @return array
	 */
	public function getLocalizedConfig(): array
	{
		return [
			'id'              => $this->getId(),
			'name'            => $this->getName(),
			'tile_url'        => TileProvider::getTileUrl($this->getId(), $this->config, $this->styleOverride),
			'attribution'     => TileProvider::getAttribution($this->getId(), $this->config),
			'subdomains'      => TileProvider::getSubdomains($this->getId()),
			'max_zoom'        => TileProvider::getMaxZoom($this->getId()),
			'leaflet_images'  => WGM_PLUGIN_URL . 'admin/assets/third-party/leaflet/images/',
			'enable_fallback' => $this->config->get('_wgm_enable_engine_fallback', 'N') === 'Y',
			'fallback_tiles'  => [
				[
					'name'        => 'ESRI World Street Map',
					'url'         => 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
					'attribution' => 'Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, USGS',
					'subdomains'  => [],
					'max_zoom'    => 18,
				],
				[
					'name'        => 'CartoDB Voyager',
					'url'         => 'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
					'attribution' => '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>',
					'subdomains'  => [],
					'max_zoom'    => 19,
				],
				[
					'name'        => 'OSM France HOT',
					'url'         => 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
					'attribution' => '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors, Tiles style by <a href="https://www.hotosm.org/" target="_blank" rel="noopener">HOT</a> hosted by <a href="https://openstreetmap.fr/" target="_blank" rel="noopener">OSM France</a>',
					'subdomains'  => ['a', 'b'],
					'max_zoom'    => 19,
				],
			],
		];
	}
}

