# Apache NetBeans 24

Extract the ZIP. In NetBeans choose File > New Project > HTML5/JavaScript > HTML5/JS Application with Existing Sources. Select the extracted folder containing index.html. Set the site root to the project folder if prompted. Finish the wizard.

Open index.html, css and js in the Projects or Files window. The application needs Node.js 22.12 or newer and npm. Install them on the computer first.

Open a terminal in the extracted folder and run:

    npm ci
    npm run dev

Visit http://localhost:3000. Stop with Ctrl+C. The included build.xml also provides install, build and run Ant targets for environments with Ant and npm available.

For Supabase setup and deployment, read SUBMISSION.md. The project runs as a web application through Node.js and Vite. No desktop JAR is required for this submission.
