package uk.stevelab.api.collections;

/**
 * What GET /api/v1/collections/{slug} returns: the full collection, or only its title when it is private and
 * the visitor has no valid PIN session. The "locked" field tells the two apart.
 */
public sealed interface PublicCollectionView permits PublicCollectionResponse, LockedCollectionResponse {
    boolean locked();
}
