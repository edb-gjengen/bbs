import { useQuery } from "@apollo/client/react";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/700.css";
import React, { useEffect, useState } from "react";

import { MenuDocument } from "../../types";
import type { MenuQuery } from "../../types";
import { serverAnswers } from "../../utils/loadPage";
import styles from "./Menu.module.css";
import { ProductTypeIcon } from "./ProductTypeIcon";
import {
  formatAlcohol,
  formatPrice,
  formatVolume,
  groupProducts,
  measureName,
  menuLayout,
  nameScale,
  sortMenu,
  splitColumns,
  symbolsWidth,
} from "./menu";
import type { Section } from "./menu";
import { MENU_GROUP_NAMES } from "./menuGroups";

/** How often an open menu looks for new prices and sold-out products. */
const REFRESH_MS = 60_000;
/** The whole page is reloaded this often, so that a screen left on for days gets a new version of BBS. */
const RELOAD_MS = 10 * 60_000;

type Product = MenuQuery["allProducts"][number];

const HEADINGS = { volume: "Vol.", alcohol: "Alk.", price: "Kr" };
type NumberColumn = keyof typeof HEADINGS;
/** Between the columns of numbers, in em. */
const NUMBER_GAP = 0.7;
/** After the prices, as in Menu.module.css. */
const EDGE = 0.3;

/** A product as it's written on the menu. */
const toRow = (product: Product, dash: boolean) => ({
  ...product,
  volume: formatVolume(product.volumeLiter),
  alcohol: formatAlcohol(product.alcoholPercent),
  price: formatPrice(product.salePriceExt, dash),
});
type Row = ReturnType<typeof toRow>;

type ColumnProps = {
  sections: Section<Row>[];
  /** In em. */
  widths: Record<NumberColumn, number>;
  scaleOf: (name: string) => number;
  flags: boolean;
  icons: boolean;
};

const Column = ({ sections, widths, scaleOf, flags, icons }: ColumnProps) => (
  <table className={styles.column}>
    <thead>
      <tr>
        <th aria-label="Navn" />
        {(["volume", "alcohol", "price"] as const).map((column) => (
          <th key={column} className={styles[column]} style={{ width: `${widths[column]}em` }}>
            {HEADINGS[column]}
          </th>
        ))}
      </tr>
    </thead>
    {sections.map(({ heading, products }) => (
      <tbody key={products[0].id}>
        {heading && (
          <tr className={styles.group}>
            <th colSpan={4} scope="rowgroup">
              {heading}
            </th>
          </tr>
        )}
        {products.map((row) => (
          <tr key={row.id}>
            <td>
              <div className={styles.product}>
                {(flags || icons) && (
                  <span className={styles.symbols}>
                    {flags && (
                      <span className={styles.flag} title={row.country?.name}>
                        {row.country?.flag}
                      </span>
                    )}
                    {icons && (
                      <span className={styles.icon}>
                        {row.productType && <ProductTypeIcon type={row.productType} />}
                      </span>
                    )}
                  </span>
                )}
                <span className={styles.label} style={{ fontSize: `${scaleOf(row.name)}em` }}>
                  {row.name}
                </span>
              </div>
            </td>
            <td className={styles.volume}>{row.volume}</td>
            <td className={styles.alcohol}>{row.alcohol}</td>
            <td className={styles.price}>{row.price}</td>
          </tr>
        ))}
      </tbody>
    ))}
  </table>
);

/** The size of an element, followed as it changes. */
const useSize = () => {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [setElement, size] as const;
};

/** The menu's font, as in Menu.module.css. Large, so that the widths are exact. */
const MEASURED_PX = 100;
const measuredFont = (bold: boolean) => `${bold ? 700 : 500} ${MEASURED_PX}px "IBM Plex Sans", sans-serif`;
/** About what a character takes, until the font is there to measure it with. */
const USUAL_CHAR_WIDTH = 0.6;

type WidthOf = (text: string, bold?: boolean) => number;

const createWidthOf = (): WidthOf => {
  const context = document.createElement("canvas").getContext("2d");
  return (text, bold = false) => {
    if (!context) return text.length * USUAL_CHAR_WIDTH;
    context.font = measuredFont(bold);
    return context.measureText(text).width / MEASURED_PX;
  };
};

/** Tells how wide a text is, in em of its own size. `texts` is everything that will be measured. */
const useWidthOf = (texts: string): WidthOf => {
  const [widthOf, setWidthOf] = useState<WidthOf>(() => (text: string) => text.length * USUAL_CHAR_WIDTH);
  useEffect(() => {
    let current = true;
    const measure = () => {
      if (current) setWidthOf(createWidthOf);
    };
    // If it can't be loaded, the menu is in the font that replaces it
    Promise.all([false, true].map((bold) => document.fonts.load(measuredFont(bold), texts))).then(measure, measure);
    return () => {
      current = false;
    };
  }, [texts]);
  return widthOf;
};

/** The menu for a screen on the wall: everything for sale, at external prices. It needs no login and no kasse. */
const Menu = (): React.JSX.Element => {
  const { data, previousData, error } = useQuery(MenuDocument, { pollInterval: REFRESH_MS });
  const [list, { width, height }] = useSize();

  useEffect(() => {
    document.title = "BBS meny";
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      // Only when the server answers: while the network is down, the menu on the screen is better than an error
      void serverAnswers().then((answers) => {
        if (answers) window.location.reload();
      });
    }, RELOAD_MS);
    return () => window.clearInterval(timer);
  }, []);

  // When the network is down, the last menu is better than an error on the wall
  const menu = data ?? previousData;
  const loaded = !!menu;
  const rows = sortMenu(menu?.allProducts ?? [], menu?.menuSort).map((product) =>
    toRow(product, !!menu?.menuPriceDash),
  );

  const widthOf = useWidthOf(rows.map((row) => row.name + row.volume + row.alcohol + row.price).join(""));
  const widest = (column: NumberColumn) =>
    Math.max(
      ...[HEADINGS[column], ...rows.map((row) => row[column])].map((text) => widthOf(text, column === "price")),
    ) + NUMBER_GAP;
  const widths = { volume: widest("volume"), alcohol: widest("alcohol"), price: widest("price") + EDGE };
  const flags = !!menu?.menuFlags;
  const icons = !!menu?.menuIcons;
  const sections = menu?.menuGrouped ? groupProducts(rows, MENU_GROUP_NAMES) : [{ products: rows }];
  const layout = menuLayout(
    sections.map(({ heading, products }) => ({
      heading,
      products: products.map(({ name }) => measureName(name, widthOf)),
    })),
    {
      numbersWidth: widths.volume + widths.alcohol + widths.price,
      besideName: symbolsWidth(flags, icons),
      width,
      height,
    },
  );
  const scaleOf = (name: string) => nameScale(measureName(name, widthOf), layout.nameRoom);

  // A click (when setting up) makes it fullscreen; F11 works too
  const goFullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  };

  return (
    <main className={styles.menu} onClick={goFullscreen}>
      {menu?.menuTitle && <h1 className={styles.title}>Meny</h1>}
      <div
        ref={list}
        className={styles.list}
        style={{ fontSize: `${layout.fontSize}px`, "--row-height": `${layout.rowHeight}px` } as React.CSSProperties}
      >
        {width > 0 &&
          splitColumns(sections, layout.rows).map((column) => (
            <Column
              key={column[0].products[0].id}
              sections={column}
              widths={widths}
              scaleOf={scaleOf}
              flags={flags}
              icons={icons}
            />
          ))}
        {loaded && rows.length === 0 && <p className={styles.notice}>Ingenting i salg akkurat nå.</p>}
        {!loaded && error && <p className={styles.notice}>Får ikke hentet menyen. Prøver igjen …</p>}
      </div>
    </main>
  );
};

export default Menu;
