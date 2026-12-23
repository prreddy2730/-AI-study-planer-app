import { memo, useId } from 'react';
import styles from './StudyLandscape.module.css';

// A fixed seed keeps the skyline identical on the server and during hydration.
function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

type Point = [number, number];

function ridge(points: Point[], roughness: number, trees = 0) {
  const random = randomSequence(51 + trees);
  const line: string[] = [];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1];
    const [end, bottom] = points[i];
    for (let j = x; j < end; j += trees ? 4 : 6) {
      const h = Math.round(y + ((bottom - y) * (j - x)) / (end - x) + roughness * (random() - 0.5));
      line.push(`${j} ${h}`);
      if (trees) line.push(`${j + 2} ${h - Math.round(random() * trees)}`);
    }
  }
  return 'M' + line.join(' ') + 'V730H-10Z';
}

const peaks = ridge(
  [
    [-10, 520],
    [555, 490],
    [702, 393],
    [745, 405],
    [825, 321],
    [850, 338],
    [884, 302],
    [958, 380],
    [1017, 349],
    [1080, 399],
    [1200, 268],
    [1235, 303],
    [1278, 243],
    [1311, 282],
    [1336, 268],
    [1450, 370],
  ],
  10,
);
const distant = ridge(
  [
    [-10, 545],
    [720, 490],
    [814, 422],
    [846, 429],
    [903, 387],
    [935, 406],
    [986, 355],
    [1007, 360],
    [1082, 277],
    [1102, 292],
    [1126, 283],
    [1162, 324],
    [1210, 353],
    [1260, 407],
    [1450, 456],
  ],
  8,
);
const forest = ridge(
  [
    [-10, 449],
    [160, 512],
    [405, 535],
    [606, 439],
    [702, 428],
    [778, 454],
    [853, 469],
    [932, 483],
    [1052, 437],
    [1140, 427],
    [1210, 400],
    [1290, 387],
    [1450, 315],
  ],
  6,
  13,
);
const bank = ridge(
  [
    [-10, 543],
    [128, 529],
    [382, 589],
    [575, 559],
    [865, 491],
    [935, 520],
    [1060, 472],
    [1131, 467],
    [1310, 385],
    [1450, 375],
  ],
  4,
  22,
);
const shore = ridge(
  [
    [-10, 650],
    [390, 700],
    [823, 680],
    [950, 635],
    [1055, 608],
    [1160, 591],
    [1210, 559],
    [1320, 531],
    [1450, 498],
  ],
  4,
);
const rnd = randomSequence(93);
const ripples = Array.from({ length: 105 }, () => ({
  x: 370 + Math.floor(rnd() * 900),
  y: 526 + Math.floor(rnd() * 155),
  width: 6 + Math.floor(rnd() * 64),
}));
const pines = [
  [1435, 542, 340],
  [1396, 548, 246],
  [1356, 540, 285],
  [1316, 556, 184],
  [1291, 569, 209],
  [1252, 568, 132],
  [1220, 580, 105],
  [1178, 601, 64],
  [1147, 606, 96],
  [1104, 614, 50],
  [1036, 632, 53],
  [70, 688, 130],
  [14, 684, 182],
  [104, 683, 88],
  [158, 695, 66],
  [1278, 669, 121],
  [1430, 716, 230],
  [1366, 694, 178],
];

export const StudyLandscape = memo(function StudyLandscape() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ref = (name: string) => `url(#${id}${name})`;
  return (
    <div className={styles.scene} aria-hidden="true">
      <svg viewBox="0 0 1440 690" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id={id + 'sky'} x2="0" y2="1">
            <stop stopColor="var(--zenith)" />
            <stop offset=".66" stopColor="var(--horizon)" />
          </linearGradient>
          <radialGradient id={id + 'light'}>
            <stop stopColor="var(--sun)" stopOpacity=".9" />
            <stop offset="1" stopColor="var(--sun)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={id + 'mist'}>
            <stop stopColor="var(--mist)" />
            <stop offset=".28" stopColor="var(--mist)" stopOpacity=".95" />
            <stop offset=".6" stopColor="var(--mist)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id + 'water'} x2="0" y2="1">
            <stop stopColor="var(--shine)" />
            <stop offset="1" stopColor="var(--lake)" />
          </linearGradient>
          <linearGradient id={id + 'silk'}>
            <stop stopColor="#ffb262" />
            <stop offset=".55" stopColor="#f66e36" />
            <stop offset="1" stopColor="#963331" />
          </linearGradient>
          <path
            id={id + 'pine'}
            d="M0 0L-5 22 -2 20 -10 36 -5 34 -14 50 -7 47 -18 65 -9 62 -22 81 -12 77 -25 94 -2 89 -2 100 2 100 2 89 26 96 13 78 21 81 10 62 18 65 7 47 14 50 5 34 10 36 2 20 5 22Z"
          />
          <path id={id + 'bird'} d="M-16 -4Q-6 -5 0 1Q6 -7 16 -8Q6 -5 0 5Q-7 -3 -16 -4Z" />
        </defs>
        <rect width="1440" height="690" fill={ref('sky')} />
        <circle className={styles.glow} cx="952" cy="320" r="335" fill={ref('light')} />
        <circle cx="952" cy="320" r="81" fill="var(--sun)" />
        <g fill="var(--cloud)" className={styles.clouds}>
          <path d="M510 247q49 -5 71 -4 22 -21 47 -13 49 -50 104 -1 47 1 104 17Z" />
          <path d="M1074 200q54 -11 102 -8 31 -30 69 -12 42 -56 112 -30 43 -19 117 -15v65Z" />
          <path d="M785 296q38 -12 63 -7 32 -19 62 -4l65 9Z" />
        </g>
        <path d={peaks} fill="var(--far)" />
        <path
          d="M1151 326l49 -58 35 35 43 -60 33 39 25 -14 53 50 -55 -27 -10 7 -30 -22 -15 24 -6 -30 -32 57 -39 -36 -21 23 -5 -9Z M780 370l45 -49 25 17 34 -36 39 42 -42 -24 -11 27 -9 -6 -10 19 -27 -22Z"
          fill="var(--snow)"
        />
        <path d={distant} fill="var(--middle)" />
        <path
          d="M985 356l22 4 75 -83 -19 51 -33 31 -10 34 -105 71Z M1082 277l20 15 24 -9 31 37 -34 -17 -8 16 -18 -14 -9 19Z"
          fill="var(--snow)"
          opacity=".8"
        />
        <path
          d="M1082 283l-10 53 -41 56 -22 8 -41 48 73 -34 33 -52 22 -24Z M1125 309l36 16 92 94 -57 -14Z"
          fill="var(--far)"
          opacity=".75"
        />
        <path d={forest} fill="var(--forest)" />
        <path d={bank} fill="var(--bank)" />
        <path d="M0 512H1080L995 523 1280 528V690H0Z" fill={ref('water')} />
        <path
          d="M470 514H977L849 561 791 574 652 606Z M1066 531l211 2 -186 79 -74 2 -29 -22 -52 -4Z"
          fill="var(--forest)"
          opacity=".26"
        />
        <g className={styles.ripples} fill="var(--sun)">
          {ripples.map((r, i) => (
            <rect key={i} {...r} height={i % 3 ? 1 : 2} rx="1" />
          ))}
        </g>
        <path
          d="M0 470Q250 533 439 523T840 538L674 544 732 550 411 563 577 584 0 670Z"
          fill="var(--forest)"
        />
        <path d={shore} fill="var(--ink)" />
        <path d="M0 596Q180 681 400 681T852 659L1016 635 1129 624 1440 591V690H0Z" fill="var(--front)" />
        {pines.map(([x, y, h], i) => (
          <use
            key={i}
            href={'#' + id + 'pine'}
            transform={`translate(${x} ${y - h}) scale(${h / 100})`}
            fill={i < 12 ? 'var(--ink)' : 'var(--front)'}
          />
        ))}
        <rect width="1440" height="690" fill={ref('mist')} />
        <g fill="var(--ink)" className={styles.birds}>
          <use href={'#' + id + 'bird'} transform="translate(823 221) rotate(12) scale(.72)" />
          <use href={'#' + id + 'bird'} transform="translate(861 197) rotate(-9) scale(.55)" />
          <use href={'#' + id + 'bird'} transform="translate(876 227) rotate(15) scale(.4)" />
          <use href={'#' + id + 'bird'} transform="translate(798 198) scale(.36)" />
        </g>
        <g transform="translate(1087 167)">
          <g className={styles.balloon}>
            <path
              d="M-15 74L-9 94M15 74L9 94M-6 72L-4 94M6 72L4 94"
              fill="none"
              stroke="#5c3c32"
              strokeWidth="1.6"
            />
            <path d="M-11 91H11L8 104H-8Z" fill="#62352e" />
            <path d="M-11 91H2L1 103H-8Z" fill="#ae5937" />
            <path
              d="M-15 76C-27 55 -65 32 -61 -10C-58 -76 58 -76 61 -10C65 32 27 55 15 76Z"
              fill={ref('silk')}
            />
            <path
              d="M-13 76C-41 36 -78 -36 -10 -59C-53 -39 -34 36 -7 76Z M-3 76C-15 34 -20 -53 0 -59C13 -49 15 34 3 76Z M9 76C38 18 43 -40 11 -58C66 -39 44 33 14 76Z"
              fill="#ffebbe"
            />
            <path d="M11 -58C83 -42 66 26 15 76H0Q58 -13 11 -58Z" fill="#913934" opacity=".28" />
            <path d="M-17 73H17L13 80H-13Z" fill="#783831" />
          </g>
        </g>
      </svg>
    </div>
  );
});
