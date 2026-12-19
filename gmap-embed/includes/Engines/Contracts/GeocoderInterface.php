<?php

namespace WGMSRM\Engines\Contracts;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Interface GeocoderInterface
 *
 * Defines the contract for address geocoding and places autocomplete providers.
 */
interface GeocoderInterface
{
	/**
	 * Unique identifier for the geocoder (e.g. 'google', 'nominatim', 'locationiq').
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
	 * Enqueue client-side assets for this geocoder.
	 *
	 * @return void
	 */
	public function enqueueAssets(): void;

	/**
	 * Get client-side configuration for the geocoder.
	 *
	 * @return array
	 */
	public function getLocalizedConfig(): array;
}

