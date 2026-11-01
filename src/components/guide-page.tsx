export function GuidePage() {
  return (
    <section className="workspace-info-card">
      {" "}
      <div className="guide-step">
        <span>01</span>
        <div>
          <h3>Start with a document</h3>
          <p>Upload a PDF, Word document, text file or image up to 10 MB.</p>
        </div>
      </div>
      <div className="guide-step">
        <span>02</span>
        <div>
          <h3>Share with selected people</h3>
          <p>
            Open a document you own, choose Sharing, then search by username.
            Give selected people view or edit access. They sign in to access it.
          </p>
        </div>
      </div>
      <div className="guide-step">
        <span>03</span>
        <div>
          <h3>Create a protected public link</h3>
          <p>
            Create a public download link for people without an account. Add a
            password, expiration and download limit. Revoke any grant or link
            when you need to.
          </p>
        </div>
      </div>
    </section>
  );
}
