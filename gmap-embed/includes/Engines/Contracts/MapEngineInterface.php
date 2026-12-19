<?php

namespace WGMSRM\Engines\Contracts;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Interface MapEngineInterface
 *
 * Defines the contract for all map tile and rendering engines.
 */
interface MapEngineInterface
{
	/**
	 * Unique identifier for the engine (e.g. 'google_maps', 'leaflet_openfreemap').
	 *
	 * @return string
	 */
	public function getId(): string;

	/**
	 * Human-readable display name for the engine.
	 *
	 * @return string
	 */
	public function getName(): string;

	/**
	 * Register scripts, styles, and external SDKs required by the engine.
	 *
	 * @return void
	 */
	public function registerAssets(): void;

	/**
	 * Enqueue frontend and admin assets for this engine.
	 *
	 * @param string $context Context ('frontend' or 'admin').
	 * @return void
	 */
	public function enqueueAssets(string $context = 'frontend'): void;

	/**
	 * Get engine-specific client configuration to be passed to window.wgm_l.
	 *
	 * @return array
	 */
	public function getLocalizedConfig(): array;
}

