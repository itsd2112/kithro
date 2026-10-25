# Aaspaas system design package

Start with `output/pdf/aaspaas-system-design.pdf` for reading, or `aaspaas-system-design.md` for editable documentation with Mermaid diagrams.

The design reflects the selected React, NestJS, PostgreSQL, Socket.IO and Google login with server-side sessions. It replaces the earlier Supabase/Next.js implementation recommendation. It is a proposed system, not an implemented backend or a capacity guarantee.

## Files

- `content.md`: editable prose source with diagram markers.
- `diagram_specs.py`: editable diagram labels, connections, layouts and Mermaid definitions.
- `diagrams/*.mmd`: Mermaid source, usable in Mermaid-compatible documentation tools.
- `diagrams/*.svg`: scalable rendered diagrams for reuse in other documents.
- `aaspaas-system-design.md`: generated document with embedded Mermaid blocks and SVG links.
- `output/pdf/aaspaas-system-design.pdf`: generated reading copy, including clickable contents and references.
- `build.py`: reproducible document and diagram builder.

## Update and rebuild

Use Python 3 with `reportlab` installed, then run `python build.py` from this folder. The build reads `content.md` and `diagram_specs.py`; generated Markdown, Mermaid files, SVGs and the PDF are overwritten. Make durable edits in those two sources. The SVG/PDF layouts and Mermaid definitions are separate views of the same diagram specification; keep both consistent when changing a diagram.

Mermaid blocks render in tools such as compatible Markdown documentation viewers. If your editor shows source text, open the SVG beside it. The `.mmd` files are text diagram sources, not application code.

The PDF embeds fonts. The builder uses installed Liberation fonts when available; set `AASPAAS_FONT_DIR` to their folder on another machine, or use the bundled ReportLab Vera fallback. Font changes can change pagination, so review the rebuilt PDF.

PDF layout review is required after changes. This package contains a learning/reference document, not runtime Docker configuration, database migrations or an OAuth implementation. Credentials and deployment accounts are intentionally absent.
