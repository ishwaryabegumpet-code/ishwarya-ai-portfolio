Git Workflow and Branching

Branches

- "main" – Stable main branch.
- "Feature" – Used for feature development.
- "Github-workflow-documentation" – Used for Git workflow documentation.

Git Workflow

1. Start from the main branch.
2. Create a separate branch for each feature.
3. Make code changes in the feature branch.
4. Stage and commit the changes with a meaningful message.
5. Push the branch to GitHub.
6. Create a Pull Request (PR) to merge changes into main.
7. Review the changes before merging.
8. Keep the main branch stable.

Git Commands

git checkout main
git pull origin main
git checkout -b feature/my-task
git add .
git commit -m "Add workflow documentation"
git push -u origin feature/my-task

Conclusion

Git branching helps developers work independently, track changes, collaborate effectively, and maintain a stable codebase.
