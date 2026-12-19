<?php

namespace WGMSRM\Engines\Contracts;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Interface DirectionsInterface
 *
 * Defines the contract for routing and directions providers.
 */
interface DirectionsInterface
{
	/**
	 * Unique identifier for directions provider (e.g. 'google', 'openrouteservice', 'osrm').
	 *
	 * @return string
	 */
	public function getId(): string;

	/**
	 * Human-readable display name.
	 *
	 * @return string
	 */
	public function getName(): string;

	/**
	 * Register any required assets or endpoints.
	 *
	 * @return void
	 */
	public function registerAssets(): void;

	/**
	 * Enqueue client-side assets for this directions provider.
	 *
	 * @return void
	 */
	public function enqueueAssets(): void;

	/**
	 * Get client-side configuration for routing.
	 *
	 * @return array
	 */
	public function getLocalizedConfig(): array;
}

