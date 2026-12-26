const DISH_PAUSE_MILLISECONDS = 3200;
const MAXIMUM_DISH_IMAGES = 60;
const PLACEHOLDER_DISH_COUNT = 6;
const SWIPE_THRESHOLD_PIXELS = 40;

const carouselElement = document.querySelector('.carousel');
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

let dishElements = [];
let targetPosition = 0;
let currentPosition = 0;
let isCarouselVisible = false;

function loadImage(source) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = source;
  });
}

// Loads plato-1.png, plato-2.png... and stops at the first missing number.
async function findDishImages() {
  const dishImages = [];
  for (let dishNumber = 1; dishNumber <= MAXIMUM_DISH_IMAGES; dishNumber++) {
    const image = await loadImage(`assets/plato-${dishNumber}.png`);
    if (!image) break;
    image.alt = `Plato ${dishNumber} de Artemisia`;
    dishImages.push(image);
  }
  return dishImages;
}

function createPlaceholderDish(_, index) {
  const placeholder = document.createElement('div');
  placeholder.className = 'dish-placeholder';
  placeholder.textContent = `Plato ${index + 1}`;
  return placeholder;
}

function wrapInDishElement(content) {
  const dishElement = document.createElement('div');
  dishElement.className = 'dish';
  dishElement.append(content);
  return dishElement;
}

function positionDish(dishElement, dishIndex) {
  const angle = ((dishIndex - currentPosition) / dishElements.length) * Math.PI * 2;
  const closeness = (Math.cos(angle) + 1) / 2;
  const horizontalOffset = Math.sin(angle) * carouselElement.clientWidth * 0.36;
  const verticalOffset = (closeness - 0.75) * 90;
  const scale = 0.45 + closeness ** 3 * 0.9;

  dishElement.style.transform = `translate(${horizontalOffset}px, ${verticalOffset}px) scale(${scale})`;
  dishElement.style.opacity = 0.25 + closeness * 0.75;
  dishElement.style.zIndex = Math.round(closeness * 100);
}

function animateCarousel() {
  const easing = prefersReducedMotion ? 1 : 0.06;
  currentPosition += (targetPosition - currentPosition) * easing;
  if (isCarouselVisible) dishElements.forEach(positionDish);
  requestAnimationFrame(animateCarousel);
}

function setUpCarouselControls() {
  let swipeStartX = 0;

  document.querySelectorAll('[data-step]').forEach((button) => {
    button.addEventListener('click', () => { targetPosition += Number(button.dataset.step); });
  });
  carouselElement.addEventListener('pointerdown', (event) => { swipeStartX = event.clientX; });
  carouselElement.addEventListener('pointerup', (event) => {
    const swipeDistance = event.clientX - swipeStartX;
    if (Math.abs(swipeDistance) > SWIPE_THRESHOLD_PIXELS) targetPosition -= Math.sign(swipeDistance);
  });
}

async function startCarousel() {
  let dishContents = await findDishImages();
  if (!dishContents.length) dishContents = Array.from({ length: PLACEHOLDER_DISH_COUNT }, createPlaceholderDish);

  dishElements = dishContents.map(wrapInDishElement);
  carouselElement.append(...dishElements);
  setUpCarouselControls();
  new IntersectionObserver(([entry]) => { isCarouselVisible = entry.isIntersecting; }).observe(carouselElement);
  if (!prefersReducedMotion) {
    setInterval(() => { if (isCarouselVisible && !document.hidden) targetPosition++; }, DISH_PAUSE_MILLISECONDS);
  }
  animateCarousel();
}

function revealArchesOnScroll() {
  const revealObserver = new IntersectionObserver((entries) => {
    entries.filter((entry) => entry.isIntersecting).forEach((entry) => entry.target.parentElement.querySelectorAll('.reveal').forEach((arch) => arch.classList.add('is-visible')));
  });
  // The parent is observed because a fully clipped element never counts as intersecting.
  document.querySelectorAll('.reveal').forEach((arch) => revealObserver.observe(arch.parentElement));
}

function updateScrollEffects() {
  const scrollableHeight = document.documentElement.scrollHeight - innerHeight;
  document.querySelector('.scroll-progress').style.transform = `scaleX(${scrollY / scrollableHeight})`;

  document.querySelectorAll('.arch').forEach((arch) => {
    const bounds = arch.getBoundingClientRect();
    const viewProgress = Math.min(1, Math.max(0, (innerHeight - bounds.top) / (innerHeight + bounds.height)));
    arch.style.setProperty('--view-progress', viewProgress);
  });
}

addEventListener('scroll', updateScrollEffects, { passive: true });
updateScrollEffects();
revealArchesOnScroll();
startCarousel();
