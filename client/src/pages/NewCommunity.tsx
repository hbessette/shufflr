import useNewCommunityForm from "../hooks/useNewCommunityForm.ts";

export default function NewCommunity() {
  const { name, description, err, handleInputChange, handleSubmit } = useNewCommunityForm();

  return (
    <form className="content spacedSection" onSubmit={handleSubmit}>
      <h2>Create new community</h2>
      <div className="tightSection">
        <div className="smallAndGray">Name</div>
        <input
          className="notTooWide widefill"
          value={name}
          onChange={(e) => handleInputChange(e, "name")}
        />
      </div>
      <div className="tightSection">
        <div className="smallAndGray">Description</div>
        <textarea
          className="notTooWide"
          style={{ minHeight: "5rem" }}
          value={description}
          onChange={(e) => handleInputChange(e, "description")}
        ></textarea>
      </div>
      {err && <p className="error-message">{err}</p>}
      <div>
        <button className="primary narrow">Create</button>
      </div>
    </form>
  );
}
