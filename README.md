# nextjs-app

nextjs project link to live app
https://nextjs-app-seven-sandy.vercel.app/

Login:
Email: student22@myjamjar.com
Pwd: changeme

github
https://github.com/h20143840/nextjs-app

contains updated ux improvements.doc

frameworks

I chose tailwind css because it has better performace and has native integration with next.js. initally the tutorial had me install bulma but i decided to not use it due to its large bundle size and its customisation requiring you to overide sass variables.

I decided to use lucide-react for icons as it offers a large library with customisable styles, i had a look at heroicons because it is polished for tailwind but after looking in their icon library i liked the style of lucide icons more

hosting

i chose Vercel to host my application. Vercel was made by the creators of next.js so it will be simple and fast to deploy my app from there with minimal configuration. I considered cloudflare but as this project is non-commercial vercel seems like the better choice.

Structure

+---app
| | error.js
| | global-error.js
| | layout.js
| | loading.js
| | not-found.js
| | page.js
| |  
| +---(private)
| | | layout.js
| | |  
| | +---projects
| | | | layout.js
| | | | page.js
| | | |  
| | | \---[id]
| | | | layout.js
| | | | page.js
| | | |  
| | | +---edit
| | | | page.js
| | | |  
| | | +---milestones
| | | | page.js
| | | |  
| | | \---tasks
| | | page.js
| | |  
| | +---tasks
| | | | layout.js
| | | | page.js
| | | |  
| | | \---[id]
| | | | page.js
| | | |  
| | | \---edit
| | | page.js
| | |  
| | \---users
| | page.js
| |  
| \---login
| layout.js
| page.js
|  
+---components
| Breadcrumbs.js
| ChecklistSection.js
| CommentSection.js
| Dashboard.js
| HomeContent.js
| MilestoneForm.js
| MilestoneSection.js
| Modal.js
| ProjectForm.js
| ProjectOverview.js
| ProjectShell.js
| ProjectTasks.js
| RequireAuth.js
| Sidebar.js
| StatusBadge.js
| TaskDetail.js
| TaskForm.js
|  
+---lib
| api.js
| format.js
| people.js
| splitItems.js
| taskStatus.js
| useAuth.js
| useConfirm.js
| usePageTitle.js
| useRowLink.js
| users.js
| waitForNewItem.js
|  
+---public
| logo.svg
|  
\---styles
globals.css

the private (private) folder was used so i can wrap all the folders within is ith <requireAth> because that component reads the sessionstorage and can make everything within it hidden until logging in.

the [id] folders use dynamic routes it allows me to get the id from the api and using that id in the url

next.js looks for these specific files and automatically uses them:
layout.js wraps the page in its folder
page.js page that is shown
loading.js shown while a page is loading
error.js catches page crashes rendered within the wrapped within app/layout and replaces only the page area
not-found.js 404 error page
global-error.js catches crashes in the app/layout and replaces the entire page

components are reusable ui

files within lib are shared logic and hook.

api documentation https://documenter.getpostman.com/view/30237461/2sBY4HT3hk

useage of postman docs

pages that use api commands

app/(private)/projects/page.js
get/post/ projects
delete/put/ projects/id

app/(private)/tasks/page.js
get/post/ tasks
put/delete/ tasks/id

app/(private)/users/page.js
get/ tasks

components/ProjectShell.js
get/put/delete/ projects/id

components/ProjectOverview.js
get/ tasks/projects/id
get/ milestones/projects/id

components/ProjectTasks.js
get/ tasks/projects/id
post/ tasks

components/MilestoneSection.js
get/ milestones/projects/id
post/ milestones
put/delete/ milestones/id

components/TaskDetail.js
get/put/delete/ tasks/id

components/ChecklistSection.js
get/ tasks/id
post/ checklist-items
put/delete/ checklist-items/id

components/CommentSection.js
get/ comments/tasks/id or comments/projects/id
post/ comments
put/delete/ comments/id

components/Dashboard.js
get/ projects
get/ tasks
get/ comments

components/TaskForm.js
get/ projects
get/ users

lib/users.js
get/ users

lib/api.js
post/ auth/login
post/ auth/logout
