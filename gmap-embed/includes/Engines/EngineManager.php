<?php

namespace WGMSRM\Engines;

use WGMSRM\Classes\Config;
use WGMSRM\Engines\Contracts\MapEngineInterface;
use WGMSRM\Engines\Contracts\GeocoderInterface;
use WGMSRM\Engines\Contracts\DirectionsInterface;
use WGMSRM\Engines\Google\GoogleEngine;
use WGMSRM\Engines\Google\GoogleGeocoder;
use WGMSRM\Engines\Google\GoogleDirections;
use WGMSRM\Engines\Leaflet\LeafletEngine;
use WGMSRM\Engines\Nominatim\NominatimGeocoder;
use WGMSRM\Engines\LocationIQ\LocationIQGeocoder;
use WGMSRM\Engines\LocationIQ\LocationIQDirections;
use WGMSRM\Engines\OpenRouteService\ORSDirections;
use WGMSRM\Engines\OSRM\OSRMDirections;
use WGMSRM\Engines\Azure\AzureEngine;
use WGMSRM\Engines\Azure\AzureGeocoder;
use WGMSRM\Engines\Azure\AzureDirections;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class EngineManager
 *
 * Central registry and factory for map engines, geocoders, and directions providers.
 */
class EngineManager
{
	/**
	 * Singleton instance.
	 *
	 * @var self|null
	 */
	private static $instance = null;

	/**
	 * Config instance.
	 *
	 * @var Config
	 */
	protected $config;

	/**
	 * Registered engines.
	 *
	 * @var array<string, MapEngineInterface>
	 */
	protected $engines = [];

	/**
	 * Registered geocoders.
	 *
	 * @var array<string, GeocoderInterface>
	 */
	protected $geocoders = [];

	/**
	 * Registered directions providers.
	 *
	 * @var array<string, DirectionsInterface>
	 */
	protected $directions = [];

	/**
	 * Cache of enqueued engines in the current request.
	 *
	 * @var array<string, bool>
	 */
	protected static $enqueuedEngines = [];

	/**
	 * Cache of enqueued geocoders in the current request.
	 *
	 * @var array<string, bool>
	 */
	protected static $enqueuedGeocoders = [];

	/**
	 * Cache of enqueued directions providers in the current request.
	 *
	 * @var array<string, bool>
	 */
	protected static $enqueuedDirections = [];

	/**
	 * Reset static enqueued cache (used during testing).
	 *
	 * @return void
	 */
	public static function resetEnqueuedTracking(): void
	{
		self::$enqueuedEngines = [];
		self::$enqueuedGeocoders = [];
		self::$enqueuedDirections = [];
	}

	/**
	 * Get singleton instance.
	 *
	 * @param Config|null $config
	 * @return self
	 */
	public static function instance(?Config $config = null): self
	{
		if (self::$instance === null) {
			if ($config === null) {
				$config = new Config();
			}
			self::$instance = new self($config);
		}
		return self::$instance;
	}

	/**
	 * Constructor.
	 *
	 * @param Config $config
	 */
	public function __construct(Config $config)
	{
		$this->config = $config;
		$this->registerBuiltinProviders();
	}

	/**
	 * Register builtin engines and providers.
	 *
	 * @return void
	 */
	protected function registerBuiltinProviders(): void
	{
		// Google Maps
		$googleEngine = new GoogleEngine($this->config);
		$this->registerEngine($googleEngine);

		$googleGeocoder = new GoogleGeocoder($this->config);
		$this->registerGeocoder($googleGeocoder);

		$googleDirections = new GoogleDirections($this->config);
		$this->registerDirections($googleDirections);

		// Leaflet - OpenFreeMap
		$openFreeMapEngine = new LeafletEngine($this->config, 'leaflet_openfreemap');
		$this->registerEngine($openFreeMapEngine);

		// Leaflet - OpenStreetMap
		$osmEngine = new LeafletEngine($this->config, 'leaflet_osm');
		$this->registerEngine($osmEngine);

		// Leaflet - Stadia Maps
		$stadiaEngine = new LeafletEngine($this->config, 'leaflet_stadia');
		$this->registerEngine($stadiaEngine);

		// Leaflet - MapTiler
		$maptilerEngine = new LeafletEngine($this->config, 'leaflet_maptiler');
		$this->registerEngine($maptilerEngine);

		// Leaflet - LocationIQ (Full Suite)
		$locationIqEngine = new LeafletEngine($this->config, 'leaflet_locationiq');
		$this->registerEngine($locationIqEngine);

		// Leaflet - Custom Tile Server
		$customTileEngine = new LeafletEngine($this->config, 'custom_tile');
		$this->registerEngine($customTileEngine);

		// Microsoft Azure Maps (Enterprise)
		$azureEngine = new AzureEngine($this->config);
		$this->registerEngine($azureEngine);

		// Nominatim Geocoder & Cache
		$nominatimGeocoder = new NominatimGeocoder($this->config);
		$this->registerGeocoder($nominatimGeocoder);

		// LocationIQ Geocoder
		$locationIqGeocoder = new LocationIQGeocoder($this->config);
		$this->registerGeocoder($locationIqGeocoder);

		// Azure Maps Geocoder
		$azureGeocoder = new AzureGeocoder($this->config);
		$this->registerGeocoder($azureGeocoder);

		// LocationIQ Directions
		$locationIqDirections = new LocationIQDirections($this->config);
		$this->registerDirections($locationIqDirections);

		// Azure Maps Directions
		$azureDirections = new AzureDirections($this->config);
		$this->registerDirections($azureDirections);

		// OpenRouteService Directions
		$orsDirections = new ORSDirections($this->config);
		$this->registerDirections($orsDirections);

		// OSRM Directions
		$osrmDirections = new OSRMDirections($this->config);
		$this->registerDirections($osrmDirections);

		/**
		 * Action hook allowing third-party / pro companions to register engines.
		 *
		 * @param EngineManager $this
		 */
		do_action('wgm_register_map_engines', $this);
	}

	/**
	 * Register an engine.
	 *
	 * @param MapEngineInterface $engine
	 * @return self
	 */
	public function registerEngine(MapEngineInterface $engine): self
	{
		$this->engines[$engine->getId()] = $engine;
		return $this;
	}

	/**
	 * Register a geocoder.
	 *
	 * @param GeocoderInterface $geocoder
	 * @return self
	 */
	public function registerGeocoder(GeocoderInterface $geocoder): self
	{
		$this->geocoders[$geocoder->getId()] = $geocoder;
		return $this;
	}

	/**
	 * Register a directions provider.
	 *
	 * @param DirectionsInterface $directions
	 * @return self
	 */
	public function registerDirections(DirectionsInterface $directions): self
	{
		$this->directions[$directions->getId()] = $directions;
		return $this;
	}

	/**
	 * Get all registered engines.
	 *
	 * @return array<string, MapEngineInterface>
	 */
	public function getEngines(): array
	{
		return $this->engines;
	}

	/**
	 * Get all registered geocoders.
	 *
	 * @return array<string, GeocoderInterface>
	 */
	public function getGeocoders(): array
	{
		return $this->geocoders;
	}

	/**
	 * Get geocoder by ID.
	 *
	 * @param string $id
	 * @return GeocoderInterface|null
	 */
	public function getGeocoder(string $id): ?GeocoderInterface
	{
		return $this->geocoders[$id] ?? null;
	}

	/**
	 * Get all registered directions providers.
	 *
	 * @return array<string, DirectionsInterface>
	 */
	public function getDirections(): array
	{
		return $this->directions;
	}

	/**
	 * Get directions provider by ID.
	 *
	 * @param string $id
	 * @return DirectionsInterface|null
	 */
	public function getDirectionsProvider(string $id): ?DirectionsInterface
	{
		return $this->directions[$id] ?? null;
	}

	/**
	 * Get engine by ID.
	 *
	 * @param string $id
	 * @return MapEngineInterface|null
	 */
	public function getEngine(string $id): ?MapEngineInterface
	{
		return $this->engines[$id] ?? null;
	}

	/**
	 * Get active map engine.
	 *
	 * @return MapEngineInterface
	 */
	public function getActiveEngine(): MapEngineInterface
	{
		$activeId = (string) $this->config->get('_wgm_map_engine', 'google_maps');
		if (isset($this->engines[$activeId])) {
			return $this->engines[$activeId];
		}
		// Fallback to Google Maps
		return $this->engines['google_maps'];
	}

	/**
	 * Get active geocoder.
	 *
	 * @return GeocoderInterface
	 */
	public function getActiveGeocoder(): GeocoderInterface
	{
		$activeId = (string) $this->config->get('_wgm_address_provider', 'google');
		if (isset($this->geocoders[$activeId])) {
			return $this->geocoders[$activeId];
		}
		return $this->geocoders['google'];
	}

	/**
	 * Get active directions provider.
	 *
	 * @return DirectionsInterface
	 */
	public function getActiveDirections(): DirectionsInterface
	{
		$activeId = (string) $this->config->get('_wgm_directions_provider', 'google');
		if (isset($this->directions[$activeId])) {
			return $this->directions[$activeId];
		}
		return $this->directions['google'];
	}

	/**
	 * Register assets for all available engines and providers.
	 *
	 * @return void
	 */
	public function registerAllAssets(): void
	{
		foreach ($this->engines as $engine) {
			$engine->registerAssets();
		}
		foreach ($this->geocoders as $geocoder) {
			$geocoder->registerAssets();
		}
		foreach ($this->directions as $direction) {
			$direction->registerAssets();
		}
	}

	/**
	 * Enqueue assets for a specific engine and active geocoder/directions.
	 *
	 * @param string $engineId
	 * @param string $context
	 * @return void
	 */
	public function enqueueAssetsForEngine(string $engineId, string $context = 'frontend'): void
	{
		$engine = $this->getEngine($engineId) ?: $this->getActiveEngine();
		$resolvedEngineId = $engine->getId();

		if (empty(self::$enqueuedEngines[$resolvedEngineId])) {
			$engine->enqueueAssets($context);
			self::$enqueuedEngines[$resolvedEngineId] = true;
		}

		$isLeaflet = (strpos($resolvedEngineId, 'leaflet_') === 0 || $resolvedEngineId === 'custom_tile');
		$isAzure   = ($resolvedEngineId === 'azure_maps');

		$geocoder = $this->getActiveGeocoder();
		if ($isLeaflet && $geocoder->getId() === 'google') {
			$geocoder = ($resolvedEngineId === 'leaflet_locationiq') ? ($this->getGeocoder('locationiq') ?: $geocoder) : ($this->getGeocoder('nominatim') ?: $geocoder);
		} elseif ($isAzure && $geocoder->getId() === 'google') {
			$geocoder = $this->getGeocoder('azure') ?: $geocoder;
		}
		if ($geocoder && empty(self::$enqueuedGeocoders[$geocoder->getId()])) {
			$geocoder->enqueueAssets();
			self::$enqueuedGeocoders[$geocoder->getId()] = true;
		}

		$directions = $this->getActiveDirections();
		if ($isLeaflet && $directions->getId() === 'google') {
			$directions = ($resolvedEngineId === 'leaflet_locationiq') ? ($this->getDirectionsProvider('locationiq') ?: $directions) : ($this->getDirectionsProvider('osrm') ?: $directions);
		} elseif ($isAzure && $directions->getId() === 'google') {
			$directions = $this->getDirectionsProvider('azure') ?: $directions;
		}
		if ($directions && empty(self::$enqueuedDirections[$directions->getId()])) {
			$directions->enqueueAssets();
			self::$enqueuedDirections[$directions->getId()] = true;
		}
	}

	/**
	 * Enqueue assets for a specific geocoder provider.
	 *
	 * @param string $geocoderId
	 * @return void
	 */
	public function enqueueAssetsForGeocoder(string $geocoderId): void
	{
		$geocoder = $this->getGeocoder($geocoderId);
		if ($geocoder && empty(self::$enqueuedGeocoders[$geocoder->getId()])) {
			$geocoder->enqueueAssets();
			self::$enqueuedGeocoders[$geocoder->getId()] = true;
		}
	}

	/**
	 * Enqueue assets for a specific directions provider.
	 *
	 * @param string $directionsId
	 * @return void
	 */
	public function enqueueAssetsForDirections(string $directionsId): void
	{
		$directions = $this->getDirectionsProvider($directionsId);
		if ($directions && empty(self::$enqueuedDirections[$directions->getId()])) {
			$directions->enqueueAssets();
			self::$enqueuedDirections[$directions->getId()] = true;
		}
	}

	/**
	 * Enqueue assets for the currently active engine.
	 *
	 * @param string $context Context ('frontend' or 'admin').
	 * @return void
	 */
	public function enqueueActiveAssets(string $context = 'frontend'): void
	{
		$this->getActiveEngine()->enqueueAssets($context);
		$this->getActiveGeocoder()->enqueueAssets();
		$this->getActiveDirections()->enqueueAssets();
	}

	/**
	 * Get client-side engine configuration array for localization.
	 *
	 * @return array
	 */
	public function getLocalizedConfig(): array
	{
		$activeEngine = $this->getActiveEngine();
		$activeGeocoder = $this->getActiveGeocoder();
		$activeDirections = $this->getActiveDirections();

		return [
			'active_engine'       => $activeEngine->getId(),
			'active_geocoder'     => $activeGeocoder->getId(),
			'active_directions'   => $activeDirections->getId(),
			'engine'              => $activeEngine->getLocalizedConfig(),
			'geocoder'            => $activeGeocoder->getLocalizedConfig(),
			'directions'          => $activeDirections->getLocalizedConfig(),
			'custom_tile_url'     => (string) $this->config->get('_wgm_custom_tile_url', ''),
			'custom_tile_attr'    => (string) $this->config->get('_wgm_custom_tile_attribution', ''),
			'auto_fallback'       => $this->config->get('_wgm_enable_engine_fallback', 'N') === 'Y',
			'nominatim_cache_ttl' => absint($this->config->get('_wgm_nominatim_cache_ttl', 30)),
		];
	}
}

