import { Fragment, useEffect, useState } from "react";
import { getTeacherResultsAxiosFunction } from "../../service/api";

const STATUS_MARK = {
  correct: "✓",
  wrong: "✗",
  blank: "–",
  invalid: "!",
};

function marksFor(result, start, end) {
  const answers = Array.isArray(result.answers) ? result.answers : [];

  return Array.from({ length: end - start + 1 }, (_, index) => {
    const questionNumber = start + index;
    const answer = answers.find(
      (item) => Number(item.questionNumber) === questionNumber
    );
    return STATUS_MARK[answer?.status] || "–";
  }).join("");
}

function issueLists(result) {
  const answers = Array.isArray(result.answers) ? result.answers : [];

  const list = (predicate) =>
    answers
      .filter(predicate)
      .map((answer) => `Q${answer.questionNumber}`);

  return {
    unattempted: list((answer) => answer.status === "blank"),
    wrong: list((answer) => answer.status === "wrong"),
    multiple: list((answer) => answer.status === "invalid"),
    review: answers
      .filter((answer) => answer.needsReview)
      .map((answer) => {
        const reason =
          answer.status === "invalid"
            ? "multiple marks"
            : answer.confidence != null
              ? `${Math.round(answer.confidence * 100)}% confidence`
              : "low confidence";

        return `Q${answer.questionNumber} (${reason})`;
      }),
  };
}

function questionText(list) {
  return list.length > 0 ? list.join(", ") : "—";
}

function groupResults(results) {
  return results.reduce((groups, result) => {
    const key = `${result.quizTitle}|${result.set}|${result.className || ""}`;

    if (!groups[key]) {
      groups[key] = {
        key,
        quizTitle: result.quizTitle,
        set: result.set,
        className: result.className,
        rows: [],
      };
    }

    groups[key].rows.push(result);
    return groups;
  }, {});
}

function csvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function downloadCsv(group) {
  const header =
    "Name,Reg#,Quiz,Set,Correct,Incorrect,Unattempted,Total,Max,Percentage,Grade,UnattemptedQ,WrongQ,MultipleQ,NeedsReviewQ\n";

  const rows = group.rows
    .map((result) => {
      const issues = issueLists(result);

      return [
        result.studentName,
        result.registrationNumber,
        result.quizTitle,
        result.set,
        result.correctCount,
        result.wrongCount,
        result.blankCount,
        result.score,
        result.maxQuestions,
        `${result.percentage}%`,
        result.grade,
        issues.unattempted.join(" "),
        issues.wrong.join(" "),
        issues.multiple.join(" "),
        issues.review.join(" | "),
      ]
        .map(csvCell)
        .join(",");
    })
    .join("\n");

  const blob = new Blob([header + rows], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `${group.quizTitle}-${group.set}-results.csv`.replace(
    /[^a-z0-9._-]+/gi,
    "-"
  );
  link.click();
  URL.revokeObjectURL(url);
}

export default function Results() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadResults() {
      try {
        const response = await getTeacherResultsAxiosFunction();
        setResults(response.data || []);
      } catch (loadError) {
        console.error("Failed to load results", loadError);
        setError("Could not load results. Make sure you are logged in as a teacher.");
      } finally {
        setLoading(false);
      }
    }

    loadResults();
  }, []);

  const groups = Object.values(groupResults(results));

  return (
    <>
      <h2 className="mb-1">Results</h2>
      <p className="text-muted mb-4">Grades for scanned sheets (your quizzes only).</p>

      {loading && <div className="alert alert-info">Loading results...</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {!loading && !error && groups.length === 0 && (
        <div className="alert alert-secondary">
          No results yet. Scan a sheet from Upload &amp; Scan.
        </div>
      )}

      {groups.map((group) => (
        <div className="card mb-4" key={group.key}>
          <div className="card-body">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h6 className="mb-0">
                {group.quizTitle}{" "}
                <span className="badge bg-secondary">{group.set}</span>
                {group.className ? ` · ${group.className}` : ""}
              </h6>

              <button
                className="btn btn-warning btn-sm"
                onClick={() => downloadCsv(group)}
              >
                <i className="bi bi-download me-1"></i> Download CSV
              </button>
            </div>

            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Reg#</th>
                    <th>Part I (Q1–Q8)</th>
                    <th>Part II (Q9–Q16)</th>
                    <th>✓</th>
                    <th>✗</th>
                    <th>–</th>
                    <th>Total</th>
                    <th>%</th>
                    <th>Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {group.rows.map((result) => {
                    const issues = issueLists(result);
                    const hasIssues =
                      issues.unattempted.length ||
                      issues.wrong.length ||
                      issues.multiple.length ||
                      issues.review.length;

                    return (
                      <Fragment key={result._id}>
                        <tr>
                          <td>{result.studentName || "—"}</td>
                          <td>{result.registrationNumber}</td>
                          <td>{marksFor(result, 1, 8)}</td>
                          <td>{marksFor(result, 9, 16)}</td>
                          <td>{result.correctCount}</td>
                          <td>{result.wrongCount}</td>
                          <td>{result.blankCount}</td>
                          <td>
                            {result.score}/{result.maxQuestions}
                          </td>
                          <td>{result.percentage}%</td>
                          <td>
                            <span className="badge bg-warning text-dark">
                              {result.grade}
                            </span>
                          </td>
                        </tr>

                        {hasIssues && (
                          <tr>
                            <td colSpan={10} className="pt-0">
                              <div className="small">
                                <span className="me-3">
                                  Unattempted:{" "}
                                  <strong>{questionText(issues.unattempted)}</strong>
                                </span>
                                <span className="me-3">
                                  Wrong: <strong>{questionText(issues.wrong)}</strong>
                                </span>
                                <span className="me-3">
                                  Multiple marks:{" "}
                                  <strong>{questionText(issues.multiple)}</strong>
                                </span>
                                <span>
                                  Needs review:{" "}
                                  <strong>{questionText(issues.review)}</strong>
                                </span>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ))}

      <small className="text-muted">
        <span className="fw-bold">Legend:</span> ✓ correct · ✗ wrong · – blank · ! multiple marks · needs review shown below each result
      </small>
    </>
  );
}
