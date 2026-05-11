# Habitat for Humanity Tucson Homeownership Application
This React application registers potential home buyers for a virtual Orientation class.
The App forces the user to watch the orientation video in it's entirety.
When the video completes the user can then download an application pdf file.
All video controls are enabled for subsequent views of the video to allow the user to skip around.
All information is persisted to localStorage and to a Mongo DB.

## Structure

AzureFunctions directory - contains the Azure Web Functions needed for backend web services, such as sending the
code verification email, registering the user in Mongo DB, updating the user information and their progress through the 4 step process.

Public directory - the files that the bundler needs to place in the web servers root directory

src directory - the React components


## Todo
No way to go back and edit profile information, perhaps making the progress bar interactive
- if the step has been completed then enable a click handler for the step.

Force the Address to be required.

### Notes
Use a PWA Asset generator to generate all the IOS/Android sizes such as:
npx pwa-asset-generator ./logo.svg ./public --icon-only --favicon

The html does a prefetch of the files used by the video player.

The html verifies that the users browser and network meet the requirements for React and the video player.