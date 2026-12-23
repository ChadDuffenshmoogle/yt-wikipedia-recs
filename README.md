# YouTube to Wikipedia

A Tampermonkey script that turns desktop YouTube recommendations into relevant Wikipedia articles. It is for people who use YouTube too much and like browsing Wikipedia.

Recommended videos on the home page and in the video page sidebar become Wikipedia previews with a title, picture and summary. Search, subscriptions and channel pages stay the same.

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/) in a desktop browser.
2. Open [the script](https://github.com/ChadDuffenshmoogle/yt-wikipedia-recs/raw/main/youtube-to-wikipedia.user.js) and click **Install**.
3. Refresh YouTube.

## Good to know

- Articles are chosen from the words in the video title, so some will be off. A **?** on a card means the article is a guess.
- The Tampermonkey menu has a switch for scrolling inside cards and a button that copies a report for finding problems.
- Words from video titles are sent to Wikipedia to find articles. Matches are stored in Tampermonkey for 14 days.
