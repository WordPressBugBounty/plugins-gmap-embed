<?php

namespace WGMSRM\Engines\Google;

use WGMSRM\Classes\Config;
use WGMSRM\Engines\Contracts\DirectionsInterface;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class GoogleDirections
 *
 * Implements Google Directions API provider.
 */
class GoogleDirections implements DirectionsInterface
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
		return __('Google Directions', 'gmap-embed');
	}

	/**
	 * Register assets.
	 *
	 * @return void
	 */
	public function registerAssets(): void
	{
		// Included in standard Google Maps JS API SDK
	}

	/**
	 * Enqueue assets.
	 *
	 * @return void
	 */
	public function enqueueAssets(): void
	{
		// Google Directions is powered by DirectionsService loaded via wp-gmap-api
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

