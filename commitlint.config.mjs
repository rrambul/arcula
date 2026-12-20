// Conventional commits (feat:, fix:, docs:, …), checked on every pull request.
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    // Bodies here explain the why at length; wrapped lines are not required.
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
    // Dependabot writes "chore(deps): Bump …" and cannot be told otherwise.
    "subject-case": [0],
  },
};
