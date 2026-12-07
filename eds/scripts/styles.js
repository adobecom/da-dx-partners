import { setLibs } from './utils.js';

const miloLibs = setLibs('/libs');
const paths = [`${miloLibs}/styles/styles.css`, '/eds/styles/styles.css'];

paths.forEach((path) => {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = path;
  document.head.appendChild(link);
});
