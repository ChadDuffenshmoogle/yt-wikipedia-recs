# YouTube to Wikipedia

A Tampermonkey script that turns desktop YouTube recommendations into relevant Wikipedia articles. It is for people who use YouTube too much and like browsing Wikipedia.

Recommended videos on the home page and in the video page sidebar become Wikipedia previews with a title, picture and summary. Search, subscriptions and channel pages stay the same.

![Three YouTube recommendations shown as Wikipedia previews: Super Smash Bros. Melee, Avengers: Doomsday and Blindfold chess](images/example.png)

## Setup

[Tampermonkey](https://www.tampermonkey.net/) is a free browser add-on that runs small programs, called scripts, on websites. This project is one of those scripts. No coding is needed.

### 1. Install Tampermonkey

Go to [tampermonkey.net](https://www.tampermonkey.net/), pick your browser, and install it from the store page that opens.

### 2. Allow it to run scripts

Firefox users can skip this step.

1. Right-click the Tampermonkey icon near the address bar. If it is missing, click the puzzle piece icon first.
2. Click **Manage extension**.
3. Turn on **Allow User Scripts**.

No such switch? Open `chrome://extensions` or `edge://extensions` and turn on **Developer mode** instead.

### 3. Add the script

**Quick way:** [open this link](https://github.com/ChadDuffenshmoogle/yt-wikipedia-recs/raw/main/youtube-to-wikipedia.user.js) and click **Install**.

**If that does not work,** copy and paste it:

1. Open [the script](https://github.com/ChadDuffenshmoogle/yt-wikipedia-recs/blob/main/youtube-to-wikipedia.user.js) and click the **Copy raw file** icon at the top right of the code.
2. Click the Tampermonkey icon and choose **Create a new script**.
3. Delete everything in the editor that opens.
4. Paste the script with **Ctrl+V** (**Cmd+V** on Mac).
5. Save with **Ctrl+S** (**Cmd+S** on Mac).

### 4. Open YouTube

Open or refresh [YouTube](https://www.youtube.com/). The recommended videos should turn into Wikipedia previews. If Tampermonkey asks to connect to Wikipedia, allow it.

### Updating later

Click the Tampermonkey icon, open **Dashboard**, and click "YouTube to Wikipedia". Replace all of the old code with the new version, save, and refresh YouTube.

### Help

**Nothing changed?** Restart the browser, then click the Tampermonkey icon on YouTube and check that "YouTube to Wikipedia" is listed and switched on.

**To turn it off,** click the Tampermonkey icon and switch the script off, then refresh YouTube.

## Good to know

- Articles are chosen from the words in the video title, so some will be off. A **?** on a card means the article is a guess.
- The Tampermonkey menu has a switch for scrolling inside cards and a button that copies a report for finding problems.
- Words from video titles are sent to Wikipedia to find articles. Matches are stored in Tampermonkey for 14 days.
