# Contributing to Desk Buddy 🤝

First of all, thank you for your interest in contributing to **Desk Buddy**!

Whether you're fixing a bug, improving the documentation, suggesting a feature, or making the project better in any way, every contribution is welcome.

**New to open source? No worries!** This guide will walk you through the entire contribution process, step by step.

## 📌 Before You Start

You don't need to be an expert developer to contribute. Just make sure you have:

- A [GitHub account](https://github.com/)
- [Git](https://git-scm.com/downloads) installed on your computer
- [Node.js](https://nodejs.org/) and npm installed
- A code editor such as [VS Code](https://code.visualstudio.com/)

If you're unsure whether Git or Node.js is installed, open your terminal and run:

```bash
git --version
node --version
npm --version
```

If these commands display version numbers, you're ready to go!

## 🚀 Getting Started

Follow these steps to set up the project on your computer.

### Step 1: Fork the Repository

A fork is your own copy of the original repository.

1. Visit the [Desk Buddy repository](https://github.com/sabeenaviklar/deskBuddy).
2. Click the **Fork** button in the top-right corner.
3. GitHub will create a copy of the project under your account.

### Step 2: Clone Your Fork

Cloning means downloading your fork to your computer.

Replace `YOUR-USERNAME` with your GitHub username.

```bash
git clone https://github.com/YOUR-USERNAME/deskBuddy.git
```

Move into the project folder:

```bash
cd deskBuddy
```

### Step 3: Connect to the Original Repository

This helps you keep your local project updated with the original repository.

```bash
git remote add upstream https://github.com/sabeenaviklar/deskBuddy.git
```

You can check your remotes using:

```bash
git remote -v
```

### Step 4: Install Dependencies

Dependencies are the packages required to run the project.

Run:

```bash
npm install
```

Wait until the installation is complete.

### Step 5: Run the Project

Start the development server:

```bash
npm start
```

Open your browser and visit:

```text
http://localhost:3000
```

You should now see Desk Buddy running locally!

## 🌿 Making Your First Contribution

### Step 6: Create a New Branch

A branch lets you work on your changes separately without directly modifying the main branch.

First, make sure you're on the main branch:

```bash
git checkout main
```

Get the latest changes from the original repository:

```bash
git pull upstream main
```

Now create a new branch:

```bash
git checkout -b feature/your-feature-name
```

For bug fixes, you can use:

```bash
git checkout -b fix/bug-description
```

**Examples:**
- `feature/improve-dashboard`
- `fix/todo-board-layout`
- `docs/update-readme`

### Step 7: Make Your Changes

Now you're ready to contribute!

You can:
- Fix existing bugs.
- Improve the user interface.
- Add useful features.
- Improve existing documentation.
- Make the application more responsive.

A few things to keep in mind:

- Keep your changes focused on the issue you're working on.
- Follow the existing project structure and coding style.
- Avoid changing unrelated files.
- Test your changes before submitting them.

### Step 8: Save Your Changes

After making your changes, check which files were modified:

```bash
git status
```

Add your changes:

```bash
git add .
```

Create a commit:

```bash
git commit -m "feat: describe your changes"
```

A commit is simply a saved snapshot of your work.

**Suggested commit prefixes:**

| Prefix | When to use |
|---|---|
| `feat:` | Adding a new feature |
| `fix:` | Fixing a bug |
| `docs:` | Updating documentation |
| `style:` | Styling or formatting changes |
| `refactor:` | Improving existing code |
| `test:` | Adding or updating tests |

### Step 9: Push Your Changes

Upload your branch to your GitHub fork:

```bash
git push origin feature/your-feature-name
```

Replace the branch name with the one you created earlier.

## 🔃 Creating a Pull Request

You're almost there!

1. Visit your fork on GitHub.
2. GitHub may show a **Compare & pull request** button. Click it.
3. Select the original repository as the base repository.
4. Make sure your branch is selected as the compare branch.
5. Give your pull request a clear title.
6. Explain what you changed and why.
7. If your PR fixes an existing issue, mention it using `Closes #issue-number`.
8. Click **Create pull request**.

That's it! Your contribution has been submitted for review.

Please be patient while the maintainers review your PR. They may request changes before merging it.

## ✅ Before Submitting Your PR

Please check the following:

- [ ] I have followed the project structure and coding style.
- [ ] My changes are related to the issue or feature.
- [ ] I have tested my changes locally.
- [ ] I have not committed unnecessary files.
- [ ] My commit messages are clear.
- [ ] I have provided a clear PR description.
- [ ] I have linked the related issue, if applicable.

## 💡 Need Help?

Stuck somewhere? That's completely okay!

- Check the project's [Issues](https://github.com/sabeenaviklar/deskBuddy/issues).
- Read the existing discussions before opening a new issue.
- Ask questions in the relevant issue if you need clarification.
- If you find a bug, report it with steps to reproduce it.

**Remember:** Every experienced developer was once a beginner. Don't hesitate to make your first contribution!

Happy Contributing! 💙
