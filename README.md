# YouTube to Wikipedia

A Tampermonkey script that turns desktop YouTube recommendations into relevant Wikipedia articles. It is for people who use YouTube too much and like browsing Wikipedia.

Recommended videos on the home page and in the video page sidebar become Wikipedia previews with a title, picture and summary. Search, subscriptions and channel pages stay the same.

## Setup

[Tampermonkey](https://www.tampermonkey.net/) is a free browser add-on that runs small programs, called scripts, on websites. This project is one of those scripts. No coding is needed.

1. **Add Tampermonkey to your browser.** Go to [tampermonkey.net](https://www.tampermonkey.net/), pick your browser, and install it from the store page that opens.
2. **Let it run scripts (Chrome, Edge and similar browsers).** Right-click the Tampermonkey icon near the address bar, choose **Manage extension**, and turn on **Allow User Scripts**. If the icon is missing, click the puzzle piece first. If there is no such switch, open `chrome://extensions` or `edge://extensions` and turn on **Developer mode** instead. Firefox users can skip this step.
3. **Add this script.** [Click here to open it](https://github.com/ChadDuffenshmoogle/yt-wikipedia-recs/raw/main/youtube-to-wikipedia.user.js). Tampermonkey shows an install page; click **Install**.
4. **Open or refresh [YouTube](https://www.youtube.com/).** The recommended videos should turn into Wikipedia previews. If Tampermonkey asks to connect to Wikipedia, allow it.

**Nothing changed?** Restart the browser, then click the Tampermonkey icon on YouTube and check that "YouTube to Wikipedia" is listed and switched on.

**To turn it off,** click the Tampermonkey icon and switch the script off, then refresh YouTube.

## Good to know

- Articles are chosen from the words in the video title, so some will be off. A **?** on a card means the article is a guess.
- The Tampermonkey menu has a switch for scrolling inside cards and a button that copies a report for finding problems.
- Words from video titles are sent to Wikipedia to find articles. Matches are stored in Tampermonkey for 14 days.
