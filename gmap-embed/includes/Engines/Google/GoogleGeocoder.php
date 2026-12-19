<?php

namespace WGMSRM\Engines\Google;

use WGMSRM\Classes\Config;
use WGMSRM\Engines\Contracts\GeocoderInterface;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class GoogleGeocoder
 *
 * Implements Google Places Autocomplete and Geocoding provider.
 */
class GoogleGeocoder implements GeocoderInterface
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
	}

	/**
	 * Unique identifier.
	 *
	 * @return string
	 */
	public function getId(): string
	{
		return 'google';
	}

	/**
	 * Display name.
	 *
	 * @return string
	 */
	public function getName(): string
	{
		return __('Google Places & Geocoding', 'gmap-embed');
	}

	/**
	 * Register assets.
	 *
	 * @return void
	 */
	public function registerAssets(): void
	{
		// Assets are managed by GoogleEngine via libraries=places
	}

	/**
	 * Enqueue assets.
	 *
	 * @return void
	 */
	public function enqueueAssets(): void
	{
		// Google Geocoder is powered by Google Places library loaded via wp-gmap-api
	}

	/**
	 * Localized config.
	 *
	 * @return array
	 */
	public function getLocalizedConfig(): array
	{
		return [
			'id'   => $this->getId(),
			'name' => $this->getName(),
		];
	}
}

