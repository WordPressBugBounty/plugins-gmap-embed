<?php

namespace WGMSRM\Engines\Nominatim;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class NominatimCache
 *
 * Manages Server-Side Tier 2 transient caching for Nominatim geocoding queries.
 * Complying with OpenStreetMap Acceptable Use Policy to minimize external requests.
 *
 * @since 2.0.0
 */
class NominatimCache
{
	const CACHE_PREFIX = 'wgm_nom_';

	/**
	 * Generate a deterministic cache key.
	 *
	 * @param string $query
	 * @param string $type
	 * @return string
	 */
	public static function generateKey(string $query, string $type = 'search'): string
	{
		$normalized = strtolower(trim($query));
		// Transients key max length is 172 characters.
		return self::CACHE_PREFIX . substr(md5($type . '_' . $normalized), 0, 32);
	}

	/**
	 * Retrieve cached results.
	 *
	 * @param string $key
	 * @return array|null
	 */
	public static function get(string $key): ?array
	{
		$cached = get_transient($key);
		if ($cached !== false && is_array($cached)) {
			return $cached;
		}
		return null;
	}

	/**
	 * Store results in transient cache.
	 *
	 * @param string $key
	 * @param array $data
	 * @param int $ttlDays
	 * @return bool
	 */
	public static function set(string $key, array $data, int $ttlDays = 30): bool
	{
		if ($ttlDays < 1) {
			$ttlDays = 30;
		}
		$expiration = $ttlDays * DAY_IN_SECONDS;
		return set_transient($key, $data, $expiration);
	}
}

