import { describe, expect, it } from "vitest";

import { redactPersonalInfo, totalRedactions } from "../src/modules/resume/redact.js";

const resume = [
  "Priya Sharma",
  "priya.sharma@example.com | +91 98765 43210 | Bengaluru, Karnataka 560001",
  "linkedin.com/in/priyasharma | github.com/priya-codes | https://priya.dev/portfolio",
  "Experience",
  "Senior Engineer, Acme Corp, Jan 2021 - Present",
  "Built a REST API serving 20,000 daily requests and cut response time by 35%",
  "Education",
  "B.Tech Computer Science, 2018",
  "Skills",
  "TypeScript, React, Node.js, Socket.io, ASP.NET, PostgreSQL",
  "Date of Birth: 14/03/1998",
  "Father's Name: Rakesh Sharma",
  "Marital Status: Single",
  "Address: 12, MG Road, Indiranagar, Bengaluru",
  "Declaration: I, Priya, hereby declare the above is true. - PRIYA SHARMA",
].join("\n");

// Everything below must NEVER reach the AI provider.
const secrets = [
  "Priya",
  "PRIYA",
  "Sharma",
  "priya.sharma@example.com",
  "98765",
  "43210",
  "Bengaluru",
  "Karnataka",
  "560001",
  "linkedin.com/in/priyasharma",
  "github.com/priya-codes",
  "priya.dev",
  "14/03/1998",
  "Rakesh",
  "Single",
  "MG Road",
  "Indiranagar",
];

describe("redactPersonalInfo", () => {
  it("removes every personal detail from a realistic resume", () => {
    const { text } = redactPersonalInfo(resume);

    for (const secret of secrets) {
      expect(text, `"${secret}" leaked`).not.toContain(secret);
    }
  });

  it("keeps the professional content the AI needs", () => {
    const { text } = redactPersonalInfo(resume);

    expect(text).toContain("Built a REST API serving 20,000 daily requests and cut response time by 35%");
    expect(text).toContain("Senior Engineer, Acme Corp, Jan 2021 - Present");
    expect(text).toContain("B.Tech Computer Science, 2018");
    expect(text).toContain("TypeScript, React, Node.js, Socket.io, ASP.NET, PostgreSQL");
    expect(text).toContain("Experience");
  });

  it("does not mistake technologies for web addresses", () => {
    const { text, counts } = redactPersonalInfo("Skills\nNode.js, Vue.js, Socket.io, ASP.NET, Next.js");

    expect(text).toBe("Skills\nNode.js, Vue.js, Socket.io, ASP.NET, Next.js");
    expect(counts.link).toBe(0);
  });

  it("counts what it removed", () => {
    const { counts } = redactPersonalInfo(resume);

    expect(counts.email).toBe(1);
    expect(counts.phone).toBe(1);
    expect(counts.link).toBe(3);
    expect(counts.location).toBeGreaterThanOrEqual(2);
    expect(counts.personalDetail).toBe(3);
    expect(counts.name).toBeGreaterThanOrEqual(3);
    expect(totalRedactions(counts)).toBeGreaterThan(10);
  });

  it("finds the name before a separator in the first line", () => {
    const { text } = redactPersonalInfo("Priya Sharma | Full Stack Developer\nExperience\nWorked on things");

    expect(text.split("\n")[0]).toBe("[NAME] | Full Stack Developer");
  });

  it("handles an all-caps name and skips a 'Resume' title line", () => {
    const { text } = redactPersonalInfo("RESUME\nPRIYA SHARMA\nExperience\nWorked with Priya on a project");

    expect(text).not.toContain("PRIYA");
    expect(text).not.toContain("Priya");
    expect(text).toContain("Worked with [NAME] on a project");
  });

  it("leaves ordinary words alone when they match a name in lower case", () => {
    const { text } = redactPersonalInfo("Will Smith\nExperience\nI will deliver the project and will lead the team");

    expect(text).toContain("I will deliver the project and will lead the team");
    expect(text.split("\n")[0]).toBe("[NAME]");
  });

  it("does not treat a job title in the header as a place", () => {
    const { text } = redactPersonalInfo(
      "Priya Sharma\nSenior Software Engineer, Platform\npriya@example.com\nExperience\nBuilt things",
    );

    expect(text).toContain("Senior Software Engineer, Platform");
  });

  it("removes a US-style address and phone", () => {
    const { text } = redactPersonalInfo("John Miller\n(555) 123-4567 | Austin, TX 78701\nExperience\nBuilt things");

    expect(text).not.toContain("555");
    expect(text).not.toContain("Austin");
    expect(text).not.toContain("78701");
  });

  it("does not remove place names that are part of the work history", () => {
    const { text } = redactPersonalInfo(
      "Priya Sharma\nExperience\nEngineer at Acme, Mumbai, India, Jan 2020 - Dec 2021\nBuilt things",
    );

    expect(text).toContain("Engineer at Acme, Mumbai, India, Jan 2020 - Dec 2021");
  });

  it("returns text that is unchanged when there is nothing personal", () => {
    const input = "Experience\nBuilt a REST API serving 20,000 daily requests\nSkills\nTypeScript";
    const { text, counts } = redactPersonalInfo(input);

    expect(text).toBe(input);
    expect(totalRedactions(counts)).toBe(0);
  });

  describe("a US-style template resume", () => {
    const template = [
      "First Name Last Name",
      "123 Maple Dr. 617-555-1234",
      "Anywhere, MA 02116 email@email.com",
      "Profile",
      "This is where you write what work you would like to do.",
      "Experience",
      "01/2015-06/2017 Host",
      "TFI Fridays – Boston, MA",
      "Education",
      "2015 Associates Degree: Business Administration",
      "Roxbury Community College- Boston",
    ].join("\n");

    it("removes the street address and the city, state and ZIP", () => {
      const { text } = redactPersonalInfo(template);

      for (const secret of ["Maple", "123 ", "02116", "Anywhere", "617", "email@email.com"]) {
        expect(text, `"${secret}" leaked`).not.toContain(secret);
      }
    });

    it("keeps the employer's city in the work history", () => {
      const { text } = redactPersonalInfo(template);

      expect(text).toContain("TFI Fridays – Boston, MA");
    });

    it("never produces a damaged token when the name contains a token word", () => {
      const { text } = redactPersonalInfo(template);

      expect(text.split("\n")[0]).toBe("[NAME]");
      expect(text).not.toContain("[[");
    });
  });

  it("removes Indian-style street addresses in the header", () => {
    const { text } = redactPersonalInfo("Priya Sharma\n12, MG Road\npriya@example.com\nExperience\nBuilt things");

    expect(text).not.toContain("MG Road");
  });

  it("is safe to run twice", () => {
    const once = redactPersonalInfo(resume).text;
    const twice = redactPersonalInfo(once).text;

    expect(twice).toBe(once);
  });
});
