<?php

namespace WGMSRM\Engines\Azure;

use WGMSRM\Classes\Config;
use WGMSRM\Engines\AbstractEngine;
use WGMSRM\Engines\Contracts\MapEngineInterface;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class AzureEngine
 *
 * Implements Microsoft Azure Maps Web SDK v3 vector and satellite map rendering engine.
 *
 * @since 2.0.0
 */
class AzureEngine extends AbstractEngine implements MapEngineInterface
{
	/**
	 * Unique identifier.
	 *
	 * @var string
	 */
	protected $id = 'azure_maps';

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
	 */
	public function __construct(Config $config)
	{
		parent::__construct($config);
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
		return __('Microsoft Azure Maps (Enterprise)', 'gmap-embed');
	}

	/**
	 * Set optional style override for this engine instance.
	 *
	 * @param string|null $style
	 * @return self
	 */
	public function setStyleOverride(?string $style): self
	{
		if (!empty($style) && array_key_exists($style, self::getAzureStyles())) {
			$this->styleOverride = $style;
		}
		return $this;
	}

	/**
	 * Get style override.
	 *
	 * @return string|null
	 */
	public function getStyleOverride(): ?string
	{
		return $this->styleOverride;
	}

	/**
	 * Return list of supported Azure Maps Web SDK map styles.
	 *
	 * @return array<string, string>
	 */
	public static function getAzureStyles(): array
	{
		return [
			'road'                  => __('Road (Vector Default)', 'gmap-embed'),
			'satellite'             => __('Satellite (High-Resolution)', 'gmap-embed'),
			'satellite_road_labels' => __('Hybrid (Satellite + Road Labels)', 'gmap-embed'),
			'grayscale_dark'        => __('Grayscale Dark', 'gmap-embed'),
			'grayscale_light'       => __('Grayscale Light', 'gmap-embed'),
			'night'                 => __('Night Mode', 'gmap-embed'),
			'road_shaded_relief'    => __('Road Shaded Relief (Topographical)', 'gmap-embed'),
			'high_contrast_dark'    => __('High Contrast Dark', 'gmap-embed'),
		];
	}

	/**
	 * Register scripts, styles, and external SDK for Azure Maps.
	 *
	 * @return void
	 */
	public function registerAssets(): void
	{
		// Azure Maps Web SDK v3 Stylesheet
		wp_register_style(
			'wgm-azure-atlas-css',
			'https://atlas.microsoft.com/sdk/javascript/mapcontrol/3/atlas.min.css',
			[],
			'3.0.0'
		);

		// Plugin Azure Maps Cross-Theme & Popup CSS Resets
		wp_register_style(
			'wgm-azure-css',
			WGM_PLUGIN_URL . 'public/assets/css/wgm-azure.css',
			['wgm-azure-atlas-css'],
			defined('WGM_PLUGIN_VERSION') ? WGM_PLUGIN_VERSION : '2.0.0'
		);

		// Azure Maps Web SDK v3 JavaScript
		wp_register_script(
			'wgm-azure-atlas-js',
			'https://atlas.microsoft.com/sdk/javascript/mapcontrol/3/atlas.min.js',
			[],
			'3.0.0',
			true
		);

		// Core engine interfaces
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

		// Azure Maps Client Adapter
		wp_register_script(
			'wgm-engine-azure-map',
			WGM_PLUGIN_URL . 'public/assets/js/engines/azure/azure-map.js',
			['wgm-azure-atlas-js', 'wgm-engine-interface', 'wgm-engine-factory', 'jquery'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/azure/azure-map.js'),
			true
		);

		// Azure Search Geocoder
		wp_register_script(
			'wgm-engine-azure-geocoder',
			WGM_PLUGIN_URL . 'public/assets/js/engines/azure/azure-geocoder.js',
			['wgm-engine-factory', 'jquery'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/azure/azure-geocoder.js'),
			true
		);

		// Azure Route Directions
		wp_register_script(
			'wgm-engine-azure-directions',
			WGM_PLUGIN_URL . 'public/assets/js/engines/azure/azure-directions.js',
			['wgm-engine-factory', 'jquery'],
			filemtime(WGM_PLUGIN_PATH . 'public/assets/js/engines/azure/azure-directions.js'),
			true
		);
	}

	/**
	 * Enqueue frontend and admin assets for Azure Maps.
	 *
	 * @param string $context Context ('frontend' or 'admin').
	 * @return void
	 */
	public function enqueueAssets(string $context = 'frontend'): void
	{
		wp_enqueue_style('wgm-azure-atlas-css');
		wp_enqueue_style('wgm-azure-css');
		wp_enqueue_script('wgm-azure-atlas-js');
		wp_enqueue_script('wgm-engine-interface');
		wp_enqueue_script('wgm-engine-factory');
		wp_enqueue_script('wgm-engine-azure-map');
	}

	/**
	 * Get Azure Maps configuration to pass to window.wgm_l.
	 *
	 * @return array
	 */
	public function getLocalizedConfig(): array
	{
		$subscriptionKey = (string) $this->config->get('_wgm_azure_subscription_key', '');
		$style = $this->styleOverride ?: (string) $this->config->get('_wgm_azure_style', 'road');
		$language = (string) $this->config->get('srm_gmap_lng', 'en-US');

		return [
			'id'               => $this->getId(),
			'name'             => $this->getName(),
			'subscription_key' => $subscriptionKey,
			'style'            => $style,
			'language'         => $language,
			'styles'           => self::getAzureStyles(),
		];
	}
}

