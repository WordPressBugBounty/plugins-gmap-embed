<?php

namespace WGMSRM\Engines\Google;

use WGMSRM\Engines\AbstractEngine;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class GoogleEngine
 *
 * Implements Google Maps JavaScript API engine.
 */
class GoogleEngine extends AbstractEngine
{
	/**
	 * Unique identifier.
	 *
	 * @return string
	 */
	public function getId(): string
	{
		return 'google_maps';
	}

	/**
	 * Human-readable display name.
	 *
	 * @return string
	 */
	public function getName(): string
	{
		return __('Google Maps', 'gmap-embed');
	}

	/**
	 * Register scripts, styles, and external SDK for Google Maps.
	 *
	 * @return void
	 */
	public function registerAssets(): void
	{
		$api_key = (string) $this->config->get('wpgmap_api_key', '');
		$language = (string) $this->config->get('srm_gmap_lng', 'en');
		$region = (string) $this->config->get('srm_gmap_region', 'US');

		$api_url = add_query_arg([
			'key'       => rawurlencode($api_key),
			'libraries' => 'places',
			'language'  => rawurlencode($language),
			'region'    => rawurlencode($region),
			'callback'  => 'wgm_gmap_api_loaded',
		], 'https://maps.google.com/maps/api/js');

		// phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion
		wp_register_script(
			'wp-gmap-api',
			esc_url_raw($api_url),
			['jquery'],
			null,
			false
		);

		// Core engine adapters
		wp_register_script(
			'wgm-engine-interface',
			WGM_PLUGIN_URL . 'public/assets/js/engines/core/wgm-map-interface.js',
			[],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/core/wgm-map-interface.js'),
			true
		);

		wp_register_script(
			'wgm-engine-factory',
			WGM_PLUGIN_URL . 'public/assets/js/engines/core/wgm-engine-factory.js',
			['wgm-engine-interface'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/core/wgm-engine-factory.js'),
			true
		);

		wp_register_script(
			'wgm-engine-google-map',
			WGM_PLUGIN_URL . 'public/assets/js/engines/google/google-map.js',
			['wp-gmap-api', 'wgm-engine-interface', 'wgm-engine-factory'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/google/google-map.js'),
			true
		);

		wp_register_script(
			'wgm-engine-google-geocoder',
			WGM_PLUGIN_URL . 'public/assets/js/engines/google/google-geocoder.js',
			['wp-gmap-api', 'wgm-engine-factory'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/google/google-geocoder.js'),
			true
		);

		wp_register_script(
			'wgm-engine-google-directions',
			WGM_PLUGIN_URL . 'public/assets/js/engines/google/google-directions.js',
			['wp-gmap-api', 'wgm-engine-factory'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/google/google-directions.js'),
			true
		);
	}

	/**
	 * Enqueue assets.
	 *
	 * @param string $context Context ('frontend' or 'admin').
	 * @return void
	 */
	public function enqueueAssets(string $context = 'frontend'): void
	{
		wp_enqueue_script('wp-gmap-api');
		wp_enqueue_script('wgm-engine-interface');
		wp_enqueue_script('wgm-engine-factory');
		wp_enqueue_script('wgm-engine-google-map');
		wp_enqueue_script('wgm-engine-google-geocoder');
		wp_enqueue_script('wgm-engine-google-directions');
	}

	/**
	 * Get localized configuration.
	 *
	 * @return array
	 */
	public function getLocalizedConfig(): array
	{
		return [
			'id'      => $this->getId(),
			'name'    => $this->getName(),
			'api_key' => (string) $this->config->get('wpgmap_api_key', ''),
		];
	}
}

