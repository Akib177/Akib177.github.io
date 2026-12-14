const yearSelect = document.getElementById('contribution-year');
const chart = document.getElementById('contributions-chart');
const monthLabels = document.getElementById('contributions-months');
const weekdayLabels = document.getElementById('contributions-weekdays');
const contributionGrid = document.getElementById('contributions-grid');
const dayInMilliseconds = 24 * 60 * 60 * 1000;
const contributionRefreshInterval = 60 * 1000;
const navToggle = document.querySelector('.nav-toggle');
const navMenu = document.getElementById('primary-navigation');
let contributionData = null;
let isLoadingContributions = false;

function closeNavMenu() {
    navMenu.classList.remove('is-open');
    navToggle.setAttribute('aria-expanded', 'false');
}

navToggle.addEventListener('click', () => {
    const isExpanded = navToggle.getAttribute('aria-expanded') === 'true';
    navToggle.setAttribute('aria-expanded', String(!isExpanded));
    navMenu.classList.toggle('is-open', !isExpanded);
});

navMenu.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.closest('a')) {
        closeNavMenu();
    }
});

document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
        closeNavMenu();
        navToggle.focus();
    }
});

window.addEventListener('resize', () => {
    if (window.innerWidth >= 768) {
        closeNavMenu();
    }
});

function renderYear(year, contributions) {
    const firstDay = new Date(Date.UTC(year, 0, 1));
    const lastDay = new Date(Date.UTC(year, 11, 31));
    const gridStart = new Date(firstDay);
    gridStart.setUTCDate(gridStart.getUTCDate() - gridStart.getUTCDay());
    const gridEnd = new Date(lastDay);
    gridEnd.setUTCDate(gridEnd.getUTCDate() + (6 - gridEnd.getUTCDay()));
    const weekCount = Math.round((gridEnd - gridStart) / (7 * dayInMilliseconds));
    const yearContributions = new Map(
        contributions
            .filter(contribution => contribution.date.startsWith(`${year}-`))
            .map(contribution => [contribution.date, contribution])
    );

    chart.style.setProperty('--week-count', weekCount);
    chart.setAttribute('aria-label', `GitHub contributions in ${year}`);
    monthLabels.replaceChildren();
    contributionGrid.replaceChildren();

    for (let month = 0; month < 12; month += 1) {
        const monthStart = new Date(Date.UTC(year, month, 1));
        const weekIndex = Math.floor((monthStart - gridStart) / (7 * dayInMilliseconds));
        const label = document.createElement('span');
        label.textContent = monthStart.toLocaleString('en', { month: 'short', timeZone: 'UTC' });
        label.style.gridColumn = weekIndex + 1;
        monthLabels.append(label);
    }

    weekdayLabels.replaceChildren();
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach((day, index) => {
        const label = document.createElement('span');
        label.textContent = index === 1 || index === 3 || index === 5 ? day : '';
        weekdayLabels.append(label);
    });

    for (let timestamp = gridStart.getTime(); timestamp <= gridEnd.getTime(); timestamp += dayInMilliseconds) {
        const date = new Date(timestamp);
        const dateString = date.toISOString().slice(0, 10);
        const contribution = yearContributions.get(dateString);
        const cell = document.createElement('span');
        cell.className = `contribution-day level-${contribution ? contribution.level : 0}`;

        if (date.getUTCFullYear() === year) {
            const formattedDate = date.toLocaleDateString('en', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
                timeZone: 'UTC'
            });
            cell.title = `${contribution && contribution.level > 0 ? 'Contribution activity' : 'No contribution activity'} on ${formattedDate}`;
        } else {
            cell.setAttribute('aria-hidden', 'true');
        }

        contributionGrid.append(cell);
    }
}

async function loadContributions() {
    if (isLoadingContributions) {
        return;
    }

    isLoadingContributions = true;
    try {
        const response = await fetch('https://github-contributions-api.jogruber.de/v4/Akib177?y=all', {
            cache: 'no-store'
        });
        if (!response.ok) {
            throw new Error(`Contribution API returned ${response.status}`);
        }

        const data = await response.json();
        if (!data.total || !Array.isArray(data.contributions)) {
            throw new Error('Contribution API returned an invalid response');
        }

        const years = Object.keys(data.total)
            .map(Number)
            .filter(Number.isInteger)
            .sort((a, b) => a - b);
        if (years.length === 0) {
            throw new Error('Contribution API returned no years');
        }

        const selectedYear = Number(yearSelect.value);
        yearSelect.replaceChildren();
        years.forEach(year => {
            const option = document.createElement('option');
            option.value = year;
            option.textContent = year;
            yearSelect.append(option);
        });

        yearSelect.disabled = false;
        yearSelect.value = years.includes(selectedYear)
            ? String(selectedYear)
            : String(years[years.length - 1]);
        contributionData = data.contributions;
        renderYear(Number(yearSelect.value), contributionData);
    } catch (error) {
        console.error('Unable to load GitHub contributions.', error);
    } finally {
        isLoadingContributions = false;
    }
}

yearSelect.addEventListener('change', () => {
    if (contributionData) {
        renderYear(Number(yearSelect.value), contributionData);
    }
});

loadContributions();
window.setInterval(loadContributions, contributionRefreshInterval);
