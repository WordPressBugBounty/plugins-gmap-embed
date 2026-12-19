<?php

namespace WGMSRM\Engines;

use WGMSRM\Classes\Config;
use WGMSRM\Engines\Contracts\MapEngineInterface;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Class AbstractEngine
 *
 * Base class for all map engine implementations.
 */
abstract class AbstractEngine implements MapEngineInterface
{
	/**
	 * Config instance.
	 *
	 * @var Config
	 */
	protected $config;

	/**
	 * AbstractEngine constructor.
	 *
	 * @param Config $config
	 */
	public function __construct(Config $config)
	{
		$this->config = $config;
	}

	/**
	 * Get Config instance.
	 *
	 * @return Config
	 */
	public function getConfig(): Config
	{
		return $this->config;
	}
}

