<?php

namespace WGMSRM\Traits;

if (!defined('ABSPATH')) {
	exit;
}

trait TemplateRenderer
{
	/**
	 * Render a template file with data.
	 *
	 * @param string $template_name Relative path to template inside 'templates' dir.
	 * @param array  $data          Associative array of data to extract.
	 * @param bool   $echo          Whether to echo or return the content.
	 * @return string|void
	 */
	public function render($template_name, $data = [], $echo = false)
	{
		$template_path = WGM_PLUGIN_PATH . 'templates/' . $template_name . '.php';

		if (!file_exists($template_path)) {
			return '';
		}

		if (!empty($data)) {
			extract($data);
		}

		ob_start();
		include $template_path;
		$output = ob_get_clean();

		if ($echo) {
			echo $output; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		} else {
			return $output;
		}
	}

	/**
	 * Enqueue inline template JavaScript out-of-band so wpautop() (e.g., Elementor Text Editor / page builders)
	 * cannot inject <p>/<br> tags inside inline <script> blocks.
	 *
	 * @param string $handle   Target registered script handle.
	 * @param string $js       Raw JavaScript body (without <script> wrapper tags).
	 * @param string $position 'before' or 'after'.
	 * @return void
	 */
	public function enqueue_inline_js($handle, $js, $position = 'after')
	{
		$js = trim((string) $js);
		if ($js === '') {
			return;
		}

		$is_ajax = function_exists('wp_doing_ajax') && wp_doing_ajax();
		if (!wp_script_is($handle, 'done')) {
			wp_add_inline_script($handle, $js, $position);
			return;
		}

		// Fallback for late footer widgets rendered after the target script handle already printed.
		// Never emit inline <script> inside AJAX fragments where wpautop() can split JS HTML strings.
		if (!$is_ajax) {
			$safe_js = preg_replace('/\R\s*\R+/', "\n", str_replace(array("\r\n", "\r"), "\n", $js));
			if (function_exists('wp_print_inline_script_tag')) {
				wp_print_inline_script_tag($safe_js);
			} else {
				// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				echo '<script type="text/javascript">' . $safe_js . '</script>';
			}
		}
	}
}
