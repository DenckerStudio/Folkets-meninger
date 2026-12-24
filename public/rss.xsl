<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:atom="http://www.w3.org/2005/Atom">
  <xsl:output method="html" encoding="UTF-8" indent="yes" />

  <xsl:template match="/">
    <html lang="nb">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title><xsl:value-of select="/rss/channel/title" /> – RSS</title>
        <style>
          :root {
            color-scheme: light dark;
            --bg: #f7f8fb;
            --card: #ffffff;
            --text: #001433;
            --muted: rgba(0, 20, 51, 0.65);
            --brand: #00205b;
            --accent: #ba0c2f;
            --border: rgba(0, 32, 91, 0.12);
          }
          @media (prefers-color-scheme: dark) {
            :root {
              --bg: #0b1220;
              --card: #121a2b;
              --text: #e8eef8;
              --muted: rgba(232, 238, 248, 0.72);
              --brand: #9bb4ff;
              --accent: #ff6b8a;
              --border: rgba(155, 180, 255, 0.2);
            }
          }
          * { box-sizing: border-box; }
          body {
            margin: 0;
            font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
            background: var(--bg);
            color: var(--text);
            line-height: 1.5;
          }
          .wrap {
            max-width: 48rem;
            margin: 0 auto;
            padding: 2rem 1.25rem 3rem;
          }
          .card {
            background: var(--card);
            border: 1px solid var(--border);
            border-radius: 1rem;
            padding: 1.5rem;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
          }
          h1 {
            margin: 0 0 0.5rem;
            font-size: 1.5rem;
            font-weight: 800;
            letter-spacing: -0.02em;
          }
          .lede { margin: 0 0 1rem; color: var(--muted); font-size: 0.95rem; }
          .feed-row {
            display: flex;
            flex-wrap: wrap;
            gap: 0.75rem;
            align-items: center;
            margin: 1rem 0;
          }
          .feed-url {
            flex: 1 1 12rem;
            min-width: 0;
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 0.8rem;
            padding: 0.65rem 0.75rem;
            border-radius: 0.5rem;
            border: 1px solid var(--border);
            background: var(--bg);
            color: var(--text);
            word-break: break-all;
          }
          .btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 2.75rem;
            padding: 0.5rem 1rem;
            border-radius: 999px;
            border: none;
            font-weight: 600;
            font-size: 0.875rem;
            cursor: pointer;
            text-decoration: none;
          }
          .btn-primary { background: var(--accent); color: #fff; }
          .btn-ghost {
            background: transparent;
            color: var(--brand);
            border: 1px solid var(--border);
          }
          .items { margin-top: 1.5rem; }
          .items h2 {
            font-size: 0.75rem;
            text-transform: uppercase;
            letter-spacing: 0.16em;
            color: var(--accent);
            margin: 0 0 1rem;
          }
          ul { list-style: none; margin: 0; padding: 0; }
          li {
            border-top: 1px solid var(--border);
            padding: 1rem 0;
          }
          li:first-child { border-top: none; padding-top: 0; }
          a.item-title {
            color: var(--brand);
            font-weight: 700;
            text-decoration: none;
          }
          a.item-title:hover { text-decoration: underline; }
          .item-meta {
            margin: 0.35rem 0 0;
            font-size: 0.8rem;
            color: var(--muted);
          }
          .item-desc {
            margin: 0.5rem 0 0;
            font-size: 0.9rem;
            color: var(--muted);
          }
        </style>
      </head>
      <body>
        <div class="wrap">
          <div class="card">
            <p class="lede" style="font-size:0.75rem;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:var(--accent);margin-bottom:0.35rem;">RSS</p>
            <h1><xsl:value-of select="/rss/channel/title" /></h1>
            <p class="lede">
              RSS er et åpent format for å følge oppdateringer i en app (for eksempel NetNewsWire, Reeder eller Feedly).
              Lenken under er feed-adressen du limer inn — denne siden er bare en lesbar forhåndsvisning i nettleseren.
            </p>
            <p class="lede"><xsl:value-of select="/rss/channel/description" /></p>
            <div class="feed-row">
              <input class="feed-url" id="feed-url" readonly="readonly">
                <xsl:attribute name="value">
                  <xsl:value-of select="/rss/channel/atom:link[@rel='self']/@href" />
                </xsl:attribute>
              </input>
              <button type="button" class="btn btn-primary" id="copy-feed">Kopier RSS-lenke</button>
              <a class="btn btn-ghost" href="https://www.folkets-meninger.no">Til folkets-meninger.no</a>
            </div>
          </div>
          <section class="items">
            <h2>Siste innlegg</h2>
            <ul>
              <xsl:for-each select="/rss/channel/item">
                <li>
                  <a class="item-title" href="">
                    <xsl:attribute name="href"><xsl:value-of select="link" /></xsl:attribute>
                    <xsl:value-of select="title" />
                  </a>
                  <p class="item-meta"><xsl:value-of select="pubDate" /></p>
                  <p class="item-desc"><xsl:value-of select="description" /></p>
                </li>
              </xsl:for-each>
            </ul>
          </section>
        </div>
        <script>
          (function () {
            var btn = document.getElementById('copy-feed');
            var input = document.getElementById('feed-url');
            if (!btn || !input) return;
            btn.addEventListener('click', function () {
              var url = input.value;
              function done() {
                btn.textContent = 'Kopiert!';
                setTimeout(function () { btn.textContent = 'Kopier RSS-lenke'; }, 2000);
              }
              if (navigator.clipboard &amp;&amp; navigator.clipboard.writeText) {
                navigator.clipboard.writeText(url).then(done).catch(function () {
                  input.select();
                  try { document.execCommand('copy'); done(); } catch (e) {}
                });
              } else {
                input.select();
                try { document.execCommand('copy'); done(); } catch (e) {}
              }
            });
          })();
        </script>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>