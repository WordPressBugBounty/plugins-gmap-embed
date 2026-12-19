(function ($) {
  "use strict";

  var currentStep = 0;

  function getSelectedEngine() {
    return $('input[name="wgm_wizard_engine"]:checked').val() || "leaflet_openfreemap";
  }

  /**
   * Setup wizard tab rendering
   */
  function wpgmapRenderTab(step) {
    currentStep = step;
    var $contents = $(".wgm_setup_content");
    var $prev = $("#wgm_prev");
    var $next = $("#wgm_next");
    var $save = $("#wgm_save");
    var $stepsContainer = $(".wgm_setup_wizard_steps");

    $contents.hide();
    $contents.eq(step).show();

    // Previous button visibility
    $prev.toggle(step > 0);

    // Next vs Finish buttons
    if (step === 2) {
      $next.hide();
      $save.show();
    } else {
      $next.show();
      $save.hide();
    }

    // Step indicator visual
    $stepsContainer.attr("data-step", step);
  }

  // Initial render on Step 0 (Engine Selection) & sync active engine card state
  wpgmapRenderTab(0);
  if ($(".wgm_engine_card.active").length) {
    $(".wgm_engine_card.active").first().trigger("click");
  }

  /**
   * Engine Card Selection Click Handler
   */
  $(document).on("click", ".wgm_engine_card", function () {
    $(".wgm_engine_card").removeClass("active");
    $(this).addClass("active");

    var engine = $(this).data("engine");
    $('input[name="wgm_wizard_engine"]').prop("checked", false);
    $('input[name="wgm_wizard_engine"][value="' + engine + '"]').prop("checked", true);

    $("#wgm_step_google_box").hide();
    $("#wgm_step_stadia_box").hide();
    $("#wgm_step_maptiler_box").hide();
    $("#wgm_step_locationiq_box").hide();
    $("#wgm_step_azure_box").hide();

    if (engine === "leaflet_openfreemap") {
      $(".wgm_step_apikey").hide();
      $("#wgm_engine_selection_note").html(
        '<i class="fas fa-info-circle"></i> Selected: OpenStreetMap — You will NOT need an API key to complete setup!'
      );
    } else if (engine === "leaflet_stadia") {
      $(".wgm_step_apikey").show();
      $("#wgm_step_stadia_box").show();
      $("#wgm_engine_selection_note").html(
        '<i class="fas fa-info-circle"></i> Selected: Stadia Maps — You will enter your Stadia API Key in the next step.'
      );
    } else if (engine === "leaflet_maptiler") {
      $(".wgm_step_apikey").show();
      $("#wgm_step_maptiler_box").show();
      $("#wgm_engine_selection_note").html(
        '<i class="fas fa-info-circle"></i> Selected: MapTiler — You will enter your MapTiler API Key in the next step.'
      );
    } else if (engine === "leaflet_locationiq") {
      $(".wgm_step_apikey").show();
      $("#wgm_step_locationiq_box").show();
      $("#wgm_engine_selection_note").html(
        '<i class="fas fa-info-circle"></i> Selected: LocationIQ — You will enter your LocationIQ Access Token in the next step.'
      );
    } else if (engine === "azure_maps") {
      $(".wgm_step_apikey").show();
      $("#wgm_step_azure_box").show();
      $("#wgm_engine_selection_note").html(
        '<i class="fas fa-info-circle"></i> Selected: Microsoft Azure Maps — You will enter your Azure Maps Subscription Key in the next step.'
      );
    } else {
      $(".wgm_step_apikey").show();
      $("#wgm_step_google_box").show();
      $("#wgm_engine_selection_note").html(
        '<i class="fas fa-info-circle"></i> Selected: Google Maps — You will enter or generate your Google API Key in the next step.'
      );
    }
  });

  /**
   * Next & Previous Navigation
   */
  $(document).on("click", "#wgm_next,#wgm_prev", function (e) {
    var isNext = e.target.id === "wgm_next";
    var engine = getSelectedEngine();

    if (isNext) {
      if (currentStep === 0) {
        // From Step 0:
        if (engine === "leaflet_openfreemap") {
          // Skip API Key step directly to Language & Regional
          wpgmapRenderTab(2);
        } else {
          // Ensure correct box is shown for selected engine
          $("#wgm_step_google_box").toggle(engine === "google_maps");
          $("#wgm_step_stadia_box").toggle(engine === "leaflet_stadia");
          $("#wgm_step_maptiler_box").toggle(engine === "leaflet_maptiler");
          $("#wgm_step_locationiq_box").toggle(engine === "leaflet_locationiq");
          $("#wgm_step_azure_box").toggle(engine === "azure_maps");
          wpgmapRenderTab(1);
        }
        return false;
      }

      if (currentStep === 1) {
        // Validating API keys based on engine
        if (engine === "google_maps") {
          var apiKey = $("#wgm_key").val().trim();
          if (apiKey === "") {
            Swal.fire({
              icon: "warning",
              title: wgm_l.setup_wizard.setup_validation_msg.apikey,
              html:
                "<a href='//www.youtube.com/watch?v=1G2VksP-uX0' target='_blank' style='text-decoration: none;'><i class='dashicons dashicons-youtube'></i> See video tutorial</a>" +
                "&nbsp;&nbsp;&nbsp;<a href='https://wpgooglemap.com/documentation/wp-google-map-quick-installation?utm_source=gmap-embed&utm_medium=wordpress-plugin&utm_campaign=documentation&utm_content=setup-wizard-quick-install-link' target='_blank' style='text-decoration: none;' ><i class='fas fa-external-link-alt'></i> See help manual</a>",
            });
            return false;
          }
        } else if (engine === "leaflet_stadia") {
          var stadiaKey = $("#wgm_stadia_key").val().trim();
          if (stadiaKey === "") {
            Swal.fire({
              icon: "warning",
              title: "Please enter your Stadia Maps API Key",
              html: "<a href='https://client.stadiamaps.com/signup/' target='_blank' style='text-decoration: none;'><i class='fas fa-external-link-alt'></i> Sign up for free Stadia key</a>",
            });
            return false;
          }
        } else if (engine === "leaflet_maptiler") {
          var maptilerKey = $("#wgm_maptiler_key").val().trim();
          if (maptilerKey === "") {
            Swal.fire({
              icon: "warning",
              title: "Please enter your MapTiler API Key",
              html: "<a href='https://cloud.maptiler.com/account/keys/' target='_blank' style='text-decoration: none;'><i class='fas fa-external-link-alt'></i> Get free MapTiler key</a>",
            });
            return false;
          }
        } else if (engine === "leaflet_locationiq") {
          var locationiqKey = $("#wgm_locationiq_key").val().trim();
          if (locationiqKey === "") {
            Swal.fire({
              icon: "warning",
              title: "Please enter your LocationIQ Access Token",
              html: "<a href='https://locationiq.com/sandbox' target='_blank' style='text-decoration: none;'><i class='fas fa-external-link-alt'></i> Get free LocationIQ Access Token</a>",
            });
            return false;
          }
        } else if (engine === "azure_maps") {
          var azureKey = $("#wgm_azure_key").val().trim();
          if (azureKey === "") {
            Swal.fire({
              icon: "warning",
              title: "Please enter your Azure Maps Subscription Key",
              html: "<a href='https://portal.azure.com/#create/Microsoft.AzureMaps' target='_blank' style='text-decoration: none;'><i class='fas fa-external-link-alt'></i> Get Azure Maps Subscription Key</a>",
            });
            return false;
          }
        }
        wpgmapRenderTab(2);
        return false;
      }
    } else {
      // Previous button action
      if (currentStep === 2) {
        if (engine === "leaflet_openfreemap") {
          wpgmapRenderTab(0);
        } else {
          wpgmapRenderTab(1);
        }
        return false;
      }

      if (currentStep === 1) {
        wpgmapRenderTab(0);
        return false;
      }
    }
  });

  /**
   * Save setup wizard information
   */
  $(document).on("click", "#wgm_save", function (e) {
    e.preventDefault();
    Swal.showLoading();

    var engine = getSelectedEngine();
    var apiKey = $("#wgm_key").val().trim();
    var stadiaKey = $("#wgm_stadia_key").val() ? $("#wgm_stadia_key").val().trim() : "";
    var maptilerKey = $("#wgm_maptiler_key").val() ? $("#wgm_maptiler_key").val().trim() : "";
    var locationiqKey = $("#wgm_locationiq_key").val() ? $("#wgm_locationiq_key").val().trim() : "";
    var azureKey = $("#wgm_azure_key").val() ? $("#wgm_azure_key").val().trim() : "";
    var language = $("#wgm_gmap_lng").val();
    var regionalArea = $("#wgm_region").val();

    if (engine === "google_maps" && apiKey === "") {
      Swal.hideLoading();
      Swal.fire({
        icon: "warning",
        title: wgm_l.setup_wizard.setup_validation_msg.apikey,
      });
      return false;
    }
    if (engine === "leaflet_stadia" && stadiaKey === "") {
      Swal.hideLoading();
      Swal.fire({
        icon: "warning",
        title: "Please enter your Stadia Maps API Key",
      });
      return false;
    }
    if (engine === "leaflet_maptiler" && maptilerKey === "") {
      Swal.hideLoading();
      Swal.fire({
        icon: "warning",
        title: "Please enter your MapTiler API Key",
      });
      return false;
    }
    if (engine === "leaflet_locationiq" && locationiqKey === "") {
      Swal.hideLoading();
      Swal.fire({
        icon: "warning",
        title: "Please enter your LocationIQ Access Token",
      });
      return false;
    }
    if (engine === "azure_maps" && azureKey === "") {
      Swal.hideLoading();
      Swal.fire({
        icon: "warning",
        title: "Please enter your Azure Maps Subscription Key",
      });
      return false;
    }

    if (!language) {
      Swal.hideLoading();
      Swal.fire({
        icon: "warning",
        title: wgm_l.setup_wizard.setup_validation_msg.language,
      });
      return false;
    }

    if (!regionalArea) {
      Swal.hideLoading();
      Swal.fire({
        icon: "warning",
        title: wgm_l.setup_wizard.setup_validation_msg.regionalarea,
      });
      return false;
    }

    var data = {
      action: "wpgmapembed_save_setup_wizard",
      wgm_map_engine: engine,
      wgm_api_key: apiKey,
      wgm_stadia_key: stadiaKey,
      wgm_maptiler_key: maptilerKey,
      wgm_locationiq_key: locationiqKey,
      wgm_azure_key: azureKey,
      wgm_language: language,
      wgm_regional_area: regionalArea,
      _wpnonce: wgm_l.nonces.wpgmapembed_save_setup_wizard,
      nonce: wgm_l.nonces.wpgmapembed_save_setup_wizard,
    };

    $.post(ajaxurl, data, function (response) {
      try {
        if (typeof response === "string") response = JSON.parse(response);
      } catch (err) {
        Swal.hideLoading();
        console.error("WGM: Invalid setup response", err);
        Swal.fire({
          icon: "error",
          title: "Unexpected server response",
          text: "Please try again or contact support.",
        });
        return;
      }

      Swal.hideLoading();
      if (response.responseCode === 101) {
        Swal.fire({
          icon: "error",
          title: wgm_l.setup_wizard.setup_validation_msg.apikey,
        });
        return false;
      }
      if (response.responseCode === 102) {
        Swal.fire({
          icon: "error",
          title: wgm_l.setup_wizard.setup_validation_msg.language,
        });
        return false;
      }
      if (response.responseCode === 103) {
        Swal.fire({
          icon: "error",
          title: wgm_l.setup_wizard.setup_validation_msg.regionalarea,
        });
        return false;
      }
      if (response.responseCode === 200) {
        Swal.fire({
          icon: "success",
          title: wgm_l.setup_wizard.setup_validation_msg.success,
          confirmButtonText: "Let's Get Started",
          showCloseButton: true,
        }).then(function () {
          window.location.replace(
            wgm_l.site_url.concat("/wp-admin/admin.php?page=wpgmapembed")
          );
        });
      } else {
        Swal.fire({
          icon: "error",
          title: wgm_l.setup_wizard.setup_validation_msg.failed_to_finish,
          text: response.message || "",
        });
        return false;
      }
    }).fail(function (xhr, status, error) {
      Swal.hideLoading();
      Swal.fire({
        icon: "error",
        title: "Connection Error",
        text: "Failed to communicate with the server: " + error,
      });
    });
  });

  /**
   * What we collect modal
   */
  $(document).on("click", "#wgm_wwc_notice", function (e) {
    e.preventDefault();
    Swal.fire({
      icon: "info",
      title: wgm_l.setup_wizard.wgm_wwc_msg.title,
      text: wgm_l.setup_wizard.wgm_wwc_msg.desc,
    });
  });
})(jQuery);
