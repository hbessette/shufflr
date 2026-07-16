import { type ChangeEvent, useState, type SubmitEvent } from "react";
import useAuth from "./useAuth.ts";
import { useNavigate } from "react-router-dom";
import { createCommunity } from "../services/communityService.ts";

/**
 * Custom hook to manage community creation form logic
 * @throws if outside a LoginContext
 * @returns an object containing
 *  - Form values `name` and `description`
 *  - Possibly-null error message `err`
 *  - Form handlers `handleInputChange` and `handleSubmit`
 */
export default function useNewCommunityForm() {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const auth = useAuth();
  const navigate = useNavigate();

  /**
   * Handles form input change
   */
  const handleInputChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    field: "name" | "description",
  ) => {
    if (field === "name") {
      setName(e.target.value);
    } else if (field === "description") {
      setDescription(e.target.value);
    }
  };

  /**
   * Handles submission of the form
   */
  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (name.trim() === "") {
      setErr("A community name is required");
      return;
    }

    if (description.trim() === "") {
      setErr("A description is required");
      return;
    }

    const community = await createCommunity(auth, { name, description });
    if ("error" in community) {
      setErr(community.error);
      return;
    }

    navigate("/community");
  };

  return { name, description, err, handleInputChange, handleSubmit };
}
