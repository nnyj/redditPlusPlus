export enum FeedLocation {
    Sub,
    Home,
    Popular,
    All,
    Custom
}

export function getFeedLocation(): FeedLocation {
    const parts = window.location.pathname.toLowerCase().split(`/`).filter(Boolean);

    if (window.location.search.includes(`feed=home`) || parts.length == 0) return FeedLocation.Home;

    if (parts[0] == `r` && parts[1] == `popular`) return FeedLocation.Popular;

    if (parts[0] == `r` && parts[1] == `all`) return FeedLocation.All;

    if (parts[0] == `user` && parts[2] == `m`) return FeedLocation.Custom;

    return FeedLocation.Sub;
}

export function isOverridableLocation(location: FeedLocation) {
    return location == FeedLocation.Sub || location == FeedLocation.Custom;
}
