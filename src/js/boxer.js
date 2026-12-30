/*
 * jQuery Boxer Plugin
 * Version 0.0.4 (21 Feb 2015)
 * @requires jQuery v1.4.3 or later
 *
 * Examples at: http://chrisbautista.github.io/projects/boxerjs/
 * Copyright (c) 2014-2015 Chris Bautista @chrisbautista
 * Dual licensed under the MIT and GPL licenses:
 * http://www.opensource.org/licenses/mit-license.php
 * http://www.gnu.org/licenses/gpl.html
 */
(function ($) {

    var createBoxer = function (config) {
        var obj = config.obj;
        var hlpr = this;
        var $main;

        // A modal <dialog> moves focus in, closes on Escape and blocks the page behind it.
        function openOverlay(thumb) {
            var fade = config.fadeDuration > 0 && $.fn.fadeTo &&
                !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            var closing = false;
            var $overlay = $('<dialog></dialog>').addClass(config.overlayName)
                .attr('aria-label', thumb.title || $(thumb).text() || 'Preview')
                .append('<button type="button" class="boxer-closeBtn" aria-label="Close"></button>');

            $overlay.on(fade ? 'click cancel' : 'click', function (e) {
                if (!fade) {
                    this.close();
                    return;
                }

                // Delay Escape until the fade finishes, but let AJAX links navigate.
                if (e.type === 'cancel') e.preventDefault();
                if (closing) return;
                closing = true;
                $overlay.stop(true).fadeTo(config.fadeDuration, 0, function () {
                    this.close();
                });
            }).on('close', function () {
                $(this).remove();
                thumb.focus();
            });

            $('body').append($overlay);
            $overlay[0].showModal();
            if (fade) $overlay.css('opacity', 0).fadeTo(config.fadeDuration, 1);
            return $overlay;
        }

        function triggerBoxer(e) {
            var outSideContainer, configType, insideContainer, w, h;
            var thumb = e.target;
            e.preventDefault();
            var x = e.clientX,
                y = e.clientY;

            thumb = thumb.nodeName !== 'A' ? e.target.parentNode : thumb;

            if (thumb.nodeName !== 'A') {
                return false;
            }

            configType = $(thumb).attr('data-type') || "";


            $main = openOverlay(thumb);

            outSideContainer = document.createElement('div');
            outSideContainer.id = "imgContainer";

            insideContainer = buildInside(thumb, configType, function () {
                outSideContainer.appendChild(insideContainer);

                //setTimeout(function () {
                outSideContainer.className = 'centered';
                //}, 400)

                if ($(outSideContainer)[0].firstChild.width) {
                    w = $(outSideContainer)[0].firstChild.width;
                    h = $(outSideContainer)[0].firstChild.height;
                } else {
                    w = config.width;
                    h = config.height;
                    $($(outSideContainer)[0].firstChild).css('width', w);
                    $($(outSideContainer)[0].firstChild).css('height', h);

                }


                if (w > $(window).width() * 0.7 || h > $(window).height() * 0.7) {
                    w = parseInt(w / 2);
                    h = parseInt(h / 2);
                    $(outSideContainer)[0].firstChild.width = w;
                }//sometimes images are just too big lets fix it
                 // works gracefully for divs

                $(outSideContainer)[0].firstChild.width = w;
                $(outSideContainer)[0].firstChild.top = y;
                $(outSideContainer)[0].firstChild.left = x;
            });

            $main.append(outSideContainer);


            if (config.beforeShow) config.beforeShow();
            return false;
        }

        function buildInside(thumb, configType, callback) {
            var fragment, insideNode, text, title;
            fragment = document.createDocumentFragment();


            if (configType === "" || configType === "image") { //image

                insideNode = document.createElement("img");
                insideNode.src = thumb.href;
                insideNode.alt = $(thumb).find('img').attr('alt') || $(thumb).text() || thumb.title;
                fragment.appendChild(insideNode);

                if (thumb.title) {
                    title = document.createElement("p");
                    text = document.createTextNode(thumb.title);
                    title.appendChild(text);
                    fragment.appendChild(title);
                }

                insideNode.addEventListener("load", callback);
                insideNode.addEventListener("error", callback); // shows the alt text

            } else if (configType === "ajax") {
                insideNode = document.createElement("div");
                $(insideNode).load(thumb.href, function (response, status, xhr) {
                    if (status === "error") {
                        $(insideNode).text("This page could not be loaded.");
                    }
                    fragment.appendChild(insideNode);
                    callback(response);
                });

            }

            return fragment;
        }


        obj.off().on('click', triggerBoxer);


    };

    $.fn.boxer = function (options) {

        // This is the easiest way to have default options.
        var settings = $.extend({
            overlayName: "previewOverlay",
            fadeDuration: 0,
            width: 600,
            height: 400
        }, options);

        this.filter("div").each(function () {
            $.each(this.children, function () {
                createBoxer($.extend({obj: $(this)}, settings));
            });
        });

        return this;

    };

}(jQuery));
