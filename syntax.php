<?php
// SPDX-License-Identifier: GPL-2.0-or-later

use dokuwiki\Extension\SyntaxPlugin;
use dokuwiki\Parsing\Handler;

if (!defined('DOKU_INC')) die();

/** Marks a section to be collapsed on initial display. */
class syntax_plugin_collapsiblesections extends SyntaxPlugin
{
    public function getType() { return 'substition'; }
    public function getPType() { return 'block'; }
    public function getSort() { return 155; }

    public function connectTo($mode)
    {
        $this->Lexer->addSpecialPattern('~~COLLAPSED~~', $mode, 'plugin_collapsiblesections');
    }

    public function handle($match, $state, $pos, Handler $handler)
    {
        return [];
    }

    public function render($format, Doku_Renderer $renderer, $data)
    {
        if ($format === 'xhtml') {
            $renderer->doc .= '<div class="cs-initially-collapsed" hidden></div>';
        }
        // No visible output in metadata, print/export or other renderers.
        return true;
    }
}
