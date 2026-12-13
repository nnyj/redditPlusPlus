import { MAX_LOAD_LAG } from '../../defines';
import { dynamic } from '../../utils/dynamic';
import { appendElement } from '../../utils/element';
import { buildSvg } from '../../utils/svg';
import { checkIsRendered } from '../../utils/tools';
import { css } from '../customCSS';
import { PrefsKey, prefs } from '../settings/prefs';
import { settings } from '../settings/settings';
import { notify } from '../toaster';

import controversialSvg from '@resources/comments/sortButtons/controversial.svg';
import oldSvg from '@resources/comments/sortButtons/old.svg';
import qaSvg from '@resources/comments/sortButtons/qa.svg';
import bestSvg from '@resources/feedButtons/feedButtonBest.svg';
import newSvg from '@resources/feedButtons/feedButtonNew.svg';
import topSvg from '@resources/feedButtons/feedButtonTop.svg';

import style from './sortButtons.less';

class CommentSort {
    static BEST: string = `Best`;
    static TOP: string = `Top`;
    static NEW: string = `New`;
    static CONTROVERSIAL: string = `Controversial`;
    static OLD: string = `Old`;
    static QA: string = `QA`;
}

class CommentSortConfig {
    icon!: string;
    href!: string;
    isHidden?: boolean;
    overrideName?: string;
}

function isCurrentSort(config: CommentSortConfig): boolean {
    // if there is no sort query param, then it is the default sort (confidence)
    return (new URLSearchParams(window.location.search).get(`sort`) ?? `confidence`) == config.href;
}

const COMMENTS_SORT_CONFIGS = new Map<string, CommentSortConfig>([
    [
        CommentSort.BEST,
        {
            icon: bestSvg,
            href: `confidence`
        }
    ],
    [
        CommentSort.TOP,
        {
            icon: topSvg,
            href: `top`
        }
    ],
    [
        CommentSort.NEW,
        {
            icon: newSvg,
            href: `new`
        }
    ],
    [
        CommentSort.CONTROVERSIAL,
        {
            icon: controversialSvg,
            href: `controversial`
        }
    ],
    [
        CommentSort.OLD,
        {
            icon: oldSvg,
            href: `old`
        }
    ],
    [
        CommentSort.QA,
        {
            icon: qaSvg,
            href: `qa`,
            overrideName: `Q&A`
        }
    ]
]);

let sortButtonsRendered: boolean = false;

function getCurrentSort(): string {
    let currentSort = prefs.get(PrefsKey.COMMENTS_CURRENT_SORT);

    if (currentSort instanceof Object) {
        currentSort = CommentSort.BEST;
    }

    return currentSort;
}

export function checkSortCommentsRedirect(): boolean {
    if (settings.COMMENTS_REMEMBER_SORT.isDisabled()) return false;

    // whitelist: only a post page `/r/<sub>/comments/<id>/...` redirects, any other page shape keeps its URL
    const parts = window.location.pathname.split(`/`).filter(Boolean);
    if (parts[0] != `r` || parts[2] != `comments` || !parts[3]) return false;

    const postUrl = new URL(window.location.href);
    const sort = COMMENTS_SORT_CONFIGS.get(getCurrentSort())!.href;

    // a sort in the URL was picked by the user or the link, and the default sort needs no redirect
    if (postUrl.searchParams.has(`sort`) || sort == `confidence`) return false;

    postUrl.searchParams.set(`sort`, sort);

    window.location.replace(postUrl.toString());
    return true;
}

export async function renderCommentsSortButtons(container: Element) {
    if (settings.COMMENTS_SORT_BUTTONS.isDisabled()) return;

    css.addStyle(style, `sortButtons`);

    sortButtonsRendered = false;

    const sortContainer = await dynamic(() => container.querySelector(`comment-body-header`)?.querySelector(`.pdp-comments-tree-sort-container`), MAX_LOAD_LAG);

    if (!sortContainer || checkIsRendered(sortContainer)) {
        return;
    }

    renderSearchComments(container);

    sortContainer.querySelector(`shreddit-sort-dropdown`)!.classList.add(`pp_sortDropdown_hidden`);

    let currentSort: string = CommentSort.BEST;

    COMMENTS_SORT_CONFIGS.forEach((config, sort) => {
        if (isCurrentSort(config)) {
            currentSort = sort;
        }
    });

    COMMENTS_SORT_CONFIGS.forEach((config, sort) => {
        renderButton(sort, config);
    });

    function renderButton(sort: string, config: CommentSortConfig) {
        const button = appendElement(sortContainer!, `div`, `pp_sortButton`);
        button.classList.toggle(`pp_sortButton_active`, sort == currentSort);
        button.setAttribute(`commentSort`, sort);

        button.addEventListener(`click`, () => {
            switchSort(sort);
        });

        const iconSpan = appendElement(button, `span`);
        const iconSvg = buildSvg(config.icon, 16, 16);
        iconSpan.append(iconSvg);
        const labelSpan = appendElement(button, `span`);
        labelSpan.textContent = config.overrideName != undefined ? config.overrideName : sort;
    }

    sortButtonsRendered = true;
}

async function renderSearchComments(container: Element) {
    const searchSpan = await dynamic(
        () => container.querySelector(`comment-body-header`)?.querySelector(`pdp-comment-search-input`)?.shadowRoot?.querySelector(`button`)?.querySelector(`.text-start`),
        MAX_LOAD_LAG
    );

    if (searchSpan) {
        searchSpan.textContent = `Search`;
    }
}

let isCommentsSortLocked: boolean = false;

export function OnCommentsTreeLoaded() {
    isCommentsSortLocked = false;

    if (!sortButtonsRendered) {
        renderCommentsSortButtons(document.body);
    }
}

export async function switchSort(sort: string) {
    if (isCommentsSortLocked) {
        notify(`Unable to switch sort while loading comments`);
        return;
    }

    const sortContainer = await dynamic(() => document.body.querySelector(`comment-body-header`)?.querySelector(`.pdp-comments-tree-sort-container`), MAX_LOAD_LAG);

    if (!sortContainer) return;

    const config = COMMENTS_SORT_CONFIGS.get(sort)!;

    const newButton = sortContainer.querySelector(`data[value="${config.href.toUpperCase()}"]`) as HTMLElement;
    newButton.click();

    prefs.set(PrefsKey.COMMENTS_CURRENT_SORT, sort);

    isCommentsSortLocked = true;

    const awaitRefreshId = setInterval(() => {
        if (isCurrentSort(config)) {
            clearInterval(awaitRefreshId);

            // refresh buttons
            COMMENTS_SORT_CONFIGS.forEach((refreshConfig, refreshSort) => {
                const button = sortContainer.querySelector(`div[commentSort="${refreshSort}"]`)!;
                button.classList.toggle(`pp_sortButton_active`, refreshSort == sort);
            });
        }
    }, 20);
}
