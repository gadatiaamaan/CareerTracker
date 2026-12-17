package com.gadatiaamaan.server.model;

import java.util.EnumSet;
import java.util.Set;

/** Application status. Stored as its name. See prd.md, "Status Workflow". */
public enum AppliedStatus {
    Wishlist,
    Applied,
    Interview,
    Offer,
    Rejected,
    Withdrawn;

    /** Statuses that imply an application was submitted; entering one fills an empty applied date. */
    public static final Set<AppliedStatus> SUBMITTED = EnumSet.of(Applied, Interview, Offer, Rejected);
}
