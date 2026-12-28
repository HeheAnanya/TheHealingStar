import React from "react";
import { Link } from "react-router-dom";
import logo from "../../../../public/assets/logo.png";
import "../CSS/Footer.css";

const Footer = () => {
  return (
    <footer className="footer">
      <div className="footer-main">
        <div className="footer-column footer-brand">
          <img src={logo} alt="Healing Star" className="footer-logo" />
          <p className="footer-intro">
            A space for mindful living, self-discovery and positive energy.
            Explore our healing services and thoughtfully curated crystal collection.
          </p>
        </div>

        <div className="footer-column">
          <h3>Information</h3>
          <ul>
            <li><Link to="/about">About Us</Link></li>
            <li><Link to="/contact">Contact Us</Link></li>
            <li><Link to="/about">Our Story</Link></li>
          </ul>
        </div>

        <div className="footer-column">
          <h3>Site Map</h3>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/shop/bracelets">Shop</Link></li>
            <li><Link to="/" state={{ scrollTo: "services" }}>Our Services</Link></li>
            <li><Link to="/contact">Get in Touch</Link></li>
          </ul>
        </div>

        <div className="footer-column footer-contact">
          <h3>Contact Information</h3>
          <div className="footer-contact-item">
            <span className="footer-label">For enquiries</span>
            <a href="tel:+910000000000">+91 00000 00000</a>
          </div>
          <div className="footer-contact-item">
            <span className="footer-label">Email</span>
            <a href="mailto:hello@example.com">hello@example.com</a>
          </div>
          <div className="footer-contact-item">
            <span className="footer-label">Location</span>
            <p>Your City, India</p>
          </div>
          <p className="footer-placeholder-note">Contact details are temporary placeholders.</p>
        </div>
      </div>

      <div className="footer-bottom">
        <p>© {new Date().getFullYear()} Healing Star. All rights reserved.</p>
        <p>Made with care for your journey within.</p>
      </div>
    </footer>
  );
};

export default Footer;
